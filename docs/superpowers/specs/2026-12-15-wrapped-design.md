# Wrapped — monthly and yearly retrospective

Date: 2026-12-15. Builds on `2026-12-11-gym-app-design.md`.

## Intent

jão's partner uses Smart Fit's own app, which has a retrospective in the style of Spotify Wrapped. He wants one in `treino`, both **monthly** and **yearly**.

It serves two purposes:

1. **Keeping going.** Keeping going is the core of the app. A month summed up in one place, with its streaks, records and gaps, is another outside push to keep training.
2. **Posting.** Every card can be exported as a 9:16 image and shared, for example to an Instagram story or WhatsApp.

## Goals

- A story-style viewer: full-screen portrait cards shown one at a time, advanced and rewound by tapping, with segmented progress at the top like stories.
- A monthly Wrapped for each month that has at least one session, and a yearly Wrapped for each year that has at least one session.
- Each card can be shared as a PNG of 1080 × 1920 px, and the image is the card exactly as it is shown on screen.
- Every number is computed on the device from data the app already holds (the snapshot in IndexedDB). There is no API change and no migration.

## Non-goals

- Marking whether a workout was done with his partner. jão dropped this.
- A notification when a Wrapped becomes available. jão dropped this.
- Comparing against other people, or any social feature beyond the system share sheet.
- Server-side rendering of the images.

## Anti-goals (it fails if…)

- …a number looks precise but is a guess. Any estimate is labelled as an estimate on the card itself.
- …the weight card shows raw day-to-day noise instead of the smoothed trend.
- …the tone is cartoonish. UI text is formal Brazilian Portuguese, and the design matches the rest of the app: theme accent, Saira for display, Inter for body.
- …a card appears with too little data to mean anything. Such a card is hidden, not shown empty.

## Constraints

- Real use started on 2026-12-14. The December 2026 Wrapped has about two weeks of data, and the 2026 yearly Wrapped is essentially that December. jão is fine with this. Cards that compare against a prior period are hidden when that period has no data.
- Single user, Android through Capacitor 8, React 19, Tailwind 3.3.2, Vitest. Data shapes are in `src/domain/types.ts`.
- **A parallel piece of work is in progress in the same repo** (exercise execution videos). It owns `src/domain/types.ts`, `src/data/api.ts`, `src/components/ExerciseCard.tsx`, `src/components/ExerciseVideo.tsx`, `src/domain/fixtures.ts` and the API's `plan` module and migration `0009`. This work must not edit those files. New types go in this feature's own files, and tests build their own fixtures.
- Avoid a hand-drawn SVG human figure. jão's bar for figure art is higher than code-drawn SVG can meet, so muscle volume is shown as ranked bars.

## Approaches considered

1. **React cards, exported with `html-to-image` (chosen).** Each card is an ordinary component with entry animations. Export turns the card's DOM node into a PNG, which `@capacitor/filesystem` writes to the cache directory and `@capacitor/share` hands to the system share sheet. What is posted is exactly what is seen, and the computation stays next to the existing `src/domain/`. Risk: font or shadow differences when rasterizing inside the Android WebView, which must be checked on the device.
2. **Cards drawn on canvas.** One drawing routine renders both the on-screen card and the export, so the export is pixel-exact with no rasterizing library. Every layout becomes hand-written drawing code, with no animation and more effort to tune. It is the fallback if approach 1 fails badly in the WebView.
3. **Images rendered by the API.** This needs internet, and the design would have to be rebuilt server-side, away from the rest of the UI.

jão picked approach 1.

## The cards

"Period" means the month or the year being shown. For the current, unfinished period, everything counts up to today and the viewer says it is partial ("parcial, até hoje").

Shared rules:

- **Valid data.** Ignore anything with `deleted: true`.
- **Done days follow the app.** A done training day is exactly what `qualifyingDays` in `streak.ts` returns, which is a finished gym session with at least one live set. Streak, full weeks, done vs planned, the profile and the summary all use it, so the Wrapped never disagrees with the Home screen. *(Builder's call recorded here.)*
- **Home sessions** (`kind: 'home'`) are shown as home days on the calendar but are not done days. Their sets count in sets, reps, muscles and work, the same way `weeklyVolume` already counts them. Push-ups are bodyweight sets, so they add nothing to tonnage.
- **Bodyweight sets** (`weight_kg` = 0) count in sets and reps, but not in tonnage, the estimated one-rep max (e1RM) or work.
- **Unilateral sets** count each logged set once in set counts. Tonnage and work count both sides, multiplying by 2. *(Builder's call recorded here.)*
- **e1RM** uses the existing `e1rm()` in `trend.ts`.

### Monthly Wrapped, in order

1. **Opening.** Month name and year, and whether the month is partial.
2. **Calendar.** A month grid, with each day marked as gym, home, skipped (from `skips`), missed training day or rest. The day states come from the existing logic in `streak.ts` (`planWeek`, `DayState`), so they match the rest of the app.
3. **Done vs planned.** "N of M planned workouts". Planned days are the training days of the period, counting from the date of the first session **ever** (the app's start, 2026-12-14) and up to today when the period is partial. *(Builder's call recorded here.)* A month that starts after the app's start counts all of its training days. Before the app's start, the calendar leaves days blank instead of marking them as missed. Use the same rules as the streak, including skip compensation.
4. **Streak and full weeks.** The longest streak inside the period, and how many full weeks were completed (reuse `countFullWeeks` restricted to the period).
5. **When you train.** The most common weekday and the usual start time, as the median `started_at` rounded to the half hour.
6. **Time in the gym.** Total hours (`finished_at − started_at` of finished gym sessions) and the longest session.
7. **Skips, unfiltered.** How many days were skipped and the reasons as he wrote them. **This card is in-app only: it has no share button and never appears in exports.**
8. **Records.** How many sets in the period were records, using `isRecord` against all earlier sets, and the biggest jump. The biggest jump is the exercise whose best e1RM in the period rose most in percent over its best e1RM before the period. If the exercise has no earlier data, the comparison is the first session against the last session in the period.
9. **Before and after.** For that same exercise, the first top set of the period next to the last one, for example "Leg press: 120 kg × 10 → 140 kg × 11".
10. **Tonnage.** The total kilograms moved, shown also as "N times your body weight". Body weight is the smoothed weight at the end of the period, or the latest one available. The comparison is omitted if there is no weight.
11. **Mechanical work (estimate).** Work = load × g × range of motion × reps, summed over the sets, in kJ. Range of motion comes from a per-exercise table in a new file, `src/domain/rom.ts`, with one value in metres per seeded exercise. Exercises without a value (custom ones) are left out. The card says **"estimativa"** and shows the share of sets covered, for example "covers 87% of your sets". Hide the card if coverage is under 50%.
12. **Totals.** Sets, reps, and the most frequent exercise.
13. **Muscles.** Fractional sets per muscle over the period (the same weights as `weeklyVolume`, which are 1 for direct work and 0.5 for indirect), shown as ranked horizontal bars with labels from `muscleLabel`. Highlight the top muscle and the least-trained muscle among those that appear in the plan.
14. **Body weight.** The 7-day moving average (`movingAverage7`) at the start and at the end of the period, and the difference. Hide the card if either end has no average.
15. **Effort.** The average reps in reserve (RIR) for the period, and the hardest set: RIR 0 with the highest load relative to that exercise's best e1RM.
16. **XP and level.** XP gained in the period and the level reached (`totalXp`, `level`).
17. **Profile of the month.** One sober label derived from the numbers, with its criterion printed beneath it, for example "Constante: 95% dos treinos previstos". Candidates are Constante (adherence), Em progressão (records and the biggest jump) and Volume alto (average weekly sets). The builder sets the thresholds and writes them in the code next to the labels. One label per month, picked by a fixed priority order.
18. **Summary.** One card with the 5–6 headline numbers (workouts done of planned, longest streak, records, tonnage, top muscle, profile). This is the main card for posting.

### Yearly Wrapped

The same cards, computed over the year, with these differences:

- The calendar becomes a **12-month strip**, showing the number of workouts and the tonnage for each month, with the strongest month highlighted.
- Add **Strength across the year**: e1RM lines for the main exercises, which are the 3–4 most frequent exercises with any weight.
- Add **Milestones**: the date of the first workout, the 100th workout (if reached) and the first record of each exercise.
- Add **Year over year**: the same headline numbers against the previous year. Shown only when the previous year has sessions in at least 6 different months. The two weeks of 2026 are not enough, so the first time it appears is in the 2028 Wrapped. *(Builder's call recorded here.)*

## Where it lives

- **Entry point:** a "Retrospectivas" section at the top of the Progress screen (`src/screens/Progress.tsx`). It has the same card styling as the other sections, and lists the years and months available, most recent first, with the current one marked "parcial". *(Builder's call recorded here.)*
- **Viewer:** a full-screen overlay through the existing overlay mechanism in `App.tsx`. Tapping the right or left side moves forward or back, the X button closes it, and each card has a share button except the skips card. Animations respect `prefers-reduced-motion`.
- **Computation:** `src/domain/wrapped.ts`. Pure functions take `State`, the plan, a period and today's date, and return one typed object per card, or `null` when the card is hidden. Tests go in `src/domain/wrapped.test.ts` and are written first, following the existing domain tests.
- **Cards:** `src/components/wrapped/` holds one component per card type.
- **Share:** `src/native/share.ts` rasterizes with `html-to-image`, writes the PNG with `@capacitor/filesystem`, and calls `@capacitor/share`. In a plain browser (dev), it falls back to downloading the file.

New dependencies are `html-to-image`, `@capacitor/share` and `@capacitor/filesystem`. They need `npx cap sync android`. The parallel session confirmed it does not touch `package.json`, `package-lock.json` or `android/`.

## Left to the builder

- The visual design of each card within the app's theme (accent, gradients from `--accent`/`--accent-hi`/`--accent-soft`, and type scale).
- Range-of-motion values in `rom.ts`, written as reasonable values for each machine or movement, each with a short comment.
- The thresholds for the profile labels.
- Making sure the export embeds the Saira and Inter variable fonts, then checking the export on the device. If rasterizing is unusable there, stop and report before switching to the canvas approach.
