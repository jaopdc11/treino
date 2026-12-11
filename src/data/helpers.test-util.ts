import type { Session, SetEntry } from '../domain/types'

export interface FakeServer {
  puts: Record<string, number>
  rows: Map<string, unknown>
  /** Set to make the next requests fail: 'network' throws TypeError, a number answers with that status. */
  failWith: 'network' | number | null
  calls: string[]
}

export function installFakeFetch(): FakeServer {
  const server: FakeServer = { puts: {}, rows: new Map(), failWith: null, calls: [] }
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const path = url.replace(/^https?:\/\/[^/]+/, '')
    server.calls.push(`${init?.method ?? 'GET'} ${path}`)
    if (server.failWith === 'network') throw new TypeError('Failed to fetch')
    if (typeof server.failWith === 'number') {
      return new Response(JSON.stringify({ status: 'error', detail: 'falhou' }), { status: server.failWith })
    }
    if (init?.method === 'PUT') {
      server.puts[path] = (server.puts[path] ?? 0) + 1
      server.rows.set(path, JSON.parse(String(init.body)))
      return new Response(JSON.stringify({ status: 'success', data: {} }), { status: 200 })
    }
    if (path === '/plan') {
      return new Response(JSON.stringify({ status: 'success', data: { workouts: [], exercises: [] } }))
    }
    if (path === '/snapshot') {
      const sessions: Session[] = []
      const sets: SetEntry[] = []
      return new Response(
        JSON.stringify({
          status: 'success',
          data: { sessions, sets, weights: [], server_time: '2026-12-12T12:00:00Z' },
        }),
      )
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  return server
}
