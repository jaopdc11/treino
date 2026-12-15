import type { Plan, Session, SetEntry, Skip, Weight } from '../domain/types'

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'https://treino.api.jaopd.dev'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface Snapshot {
  sessions: Session[]
  sets: SetEntry[]
  weights: Weight[]
  skips: Skip[]
  server_time: string
}

async function request<T>(method: string, path: string, token: string | null, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  // A network failure rejects with TypeError, which callers rely on.
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let json: { status?: string; data?: T; detail?: unknown } | null = null
  try {
    json = await res.json()
  } catch {
    json = null
  }
  if (!res.ok) {
    const detail = typeof json?.detail === 'string' ? json.detail : `HTTP ${res.status}`
    throw new ApiError(res.status, detail)
  }
  return json?.data as T
}

export async function login(senha: string): Promise<string> {
  const data = await request<{ token: string }>('POST', '/auth/login', null, { senha })
  return data.token
}

export async function getPlan(token: string): Promise<Plan> {
  const p = await request<Plan>('GET', '/plan', token)
  return {
    workouts: p.workouts.map((w) => ({ ...w, updated_at: w.updated_at ?? '' })),
    exercises: p.exercises.map((e) => ({
      ...e,
      load_step_kg: Number(e.load_step_kg),
      bodyweight: Boolean(e.bodyweight),
      unilateral: Boolean(e.unilateral),
      custom: Boolean(e.custom),
      updated_at: e.updated_at ?? '',
      muscles: e.muscles.map((m) => ({ ...m, weight: Number(m.weight) as 0.5 | 1 })),
      video: e.video ?? null,
    })),
  }
}

export async function getSnapshot(token: string): Promise<Snapshot> {
  const s = await request<Snapshot>('GET', '/snapshot', token)
  return {
    ...s,
    sets: s.sets.map((x) => ({ ...x, weight_kg: Number(x.weight_kg) })),
    weights: s.weights.map((x) => ({ ...x, kg: Number(x.kg) })),
    skips: s.skips ?? [],
  }
}

export async function put(token: string, path: string, body: unknown): Promise<void> {
  await request<unknown>('PUT', path, token, body)
}
