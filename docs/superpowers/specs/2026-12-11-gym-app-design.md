# Gym app — design

Date: 2026-12-11. Working name: `treino` (folder name only; the real name is open).

Background material (training plan, research, sources) lives in a private notes file outside this repo.

## Intent

A personal Android app for jão's gym routine at Smart Fit. Single user. Nobody else uses it.

The main problem is not logging, it is **keeping going**. So the app's first job is to make each training day count and to make a missed day visible and painful. Its second job is to be a smart training log built on peer-reviewed research, with every rule linked to its source.

## Goals (v1)

1. **Workout logging at the gym**
   - The 5-day plan from `academia.md` comes preloaded: Mon push, Tue pull, Wed off, Thu legs A, Fri upper, Sat legs B, Sun off.
   - Each exercise has a set/rep range, a type (compound or isolation) and a substitute (usually a calisthenics move from the plan) for when the machine is busy.
   - Logging a set takes weight, reps and reps in reserve (RIR).
   - When an exercise opens, its last weight and reps show up first.
   - Weeks 1–4 use 2 sets per exercise, week 5 onward uses 3, counted from the first logged workout.
   - Home push-ups can be logged outside the plan and count toward weekly volume.
2. **Rest timer**
   - It starts automatically when a set is saved: 2–3 min for compounds, 1–1.5 min for isolations.
   - The end of the rest fires a **native notification that vibrates with the screen locked**. A JS timer is not enough, because Android pauses the WebView in the background.
3. **Double progression**
   - When every set of an exercise reaches the top of its rep range, the app says to raise the load next time.
   - RIR is trusted as typed and used in the rule. For compounds, raise only if the sets also ended with RIR ≥ 2. Isolations ignore RIR.
   - A load raise is shown as an achievement.
4. **Weekly volume per muscle**
   - Each exercise maps to muscles with weight 1 (direct) or 0.5 (indirect), using the fractional method from Pelland et al. 2024.
   - The app shows weekly sets per muscle.
5. **Performance drop**
   - The app shows when an exercise's performance is falling, as a trend.
   - It **does not suggest a deload**. The decision is jão's, because the "2 weeks down" trigger had no study behind it.
6. **Morning body weight**
   - One entry per day.
   - The app shows a 7-day moving average and the weekly rate against the 250–500 g/week target.
   - A home-screen **widget** shows the weight and the average and opens the entry.
7. **Streak (Duolingo-like)**
   - Training days (Mon, Tue, Thu, Fri, Sat) count only if a workout is logged.
   - Wed and Sun keep the streak on their own.
   - **One miss resets it to zero. No freezes, no exceptions, illness included** (jão's call).
   - The screen shows a flame, the number and the current week day by day, with an animation when a workout is finished.
8. **Gamification**
   - Personal records (best load, or more reps at the same load) are highlighted, and a full week earns a badge.
   - XP and levels exist and can unlock things.
   - XP **never changes training rules or data**. It is flavor only.
9. **Sources**
   - Every rule the app applies (rest times, progression, set counts, volume method, weight averaging) links to its source from `academia.md`.

## Non-goals (v1)

- Food tracking, blood pressure, sleep/Health Connect, chest-strap heart rate.
- Body measurements and progress photos.
- Tattoo mode.
- Alarm with a step-by-step wake-up sequence, and automatic messages to a training partner.
- Deload suggestions.

These stay in `academia.md` as later ideas.

## Anti-goals

- A set lost or the app frozen because the gym's mobile signal dropped.
- A rule presented as science when it has no source. If something is a rule of thumb, it says so.
- XP or levels influencing the training.
- Asking for the fingerprint between sets.

## Decided by jão

- **Client: Capacitor (Android) with a web UI**, chosen over native Kotlin/Compose for speed.
  - Kotlin only where native is required: the weight widget, the rest notification (if a plugin cannot do it) and the biometric unlock.
- **Backend on his VPS: FastAPI + PostgreSQL**, same pattern as the VPS panel. The API lives at `<name>.api.jaopd.dev`. The data lives on the VPS, **not in SQLite on the phone**.
- **Offline fallback only when offline.**
  - With network, writes go straight to the API.
  - Without network, writes go to a local queue on the phone and sync automatically when the connection returns.
  - The last-known data (plan, last loads, weight average) is cached so the app works at the gym with no signal.
- **Auth:**
  - First time: password, then the API returns a long-lived token.
  - The token is stored in the Android Keystore, protected by the **fingerprint, asked once per day**.
  - The fingerprint never leaves the phone.
- Streak, RIR, deload and XP rules as written above.

## Builder's calls (Claude's, open to veto)

- **Web stack:** React + Vite + TypeScript + Tailwind 3.3.2, matching jão's other web projects and the Capacitor shell in `web/casa-site/android-app` (Capacitor 8).
- **Flexible workout day.** The app suggests the workout by weekday, but any workout can be done on any training day, and that day counts for the streak. On his first day, jão is doing Friday's upper workout on a Saturday.
- **What counts as "logged":** a workout session finished with at least one set saved.
- **What XP unlocks:** color themes for the app, titles shown on the home screen, badge collection. jão had no preference.
- **Widget data:** the app pushes weight, average and rate to the widget through a small native bridge after each weight save or sync. The widget holds no token and never calls the API.
- **Offline queue storage:** Capacitor Preferences or IndexedDB. No SQLite.
- **UI copy** is in Portuguese, formal and polished. Gamified visuals, but no cartoon style.

## Approaches considered

| Choice | Options | Picked | Why |
|---|---|---|---|
| Client | Native Kotlin/Compose · Capacitor + web | Capacitor | jão: faster to build |
| Data | Local SQLite on phone · VPS backend | VPS backend | jão's call |
| Connectivity | Online only · local queue when offline | Local queue | Logging a set can't depend on the gym's 4G |
| Unlock | Password once + token · fingerprint every open · fingerprint once/day | Fingerprint once/day | Sweaty fingers between sets; ~30 opens per workout |

## Left to the builder

- Database schema, API shape and the sync/conflict details (single user, so last-write-wins is acceptable).
- The exact muscle map table for each exercise in the plan.
- The visual design within the rules above.
- How the performance-drop trend is computed (e.g. estimated 1RM per exercise over recent sessions).
- Deploy following the existing VPS pattern (`~/sistema/vps`).
