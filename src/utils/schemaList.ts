/**
 * Lädt die Liste der verfügbaren Schemata (Datenbanken) eines SVWS-Servers.
 * Der Endpunkt /config/db/schemata ist ohne Anmeldung erreichbar.
 * Jeder Fehler (Netzwerk, Status, JSON, Abbruch) führt zu einer leeren Liste.
 */

export function normalizeBaseUrl(url: string): string {
  let u = url.trim()
  if (!u) return ''
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = `https://${u}`
  return u.replace(/\/+$/, '')
}

export function parseSchemaList(data: unknown): string[] {
  if (!Array.isArray(data)) return []
  const result: string[] = []
  for (const entry of data) {
    let name: unknown
    if (typeof entry === 'string') {
      name = entry
    } else if (entry && typeof entry === 'object') {
      const o = entry as Record<string, unknown>
      if (o.isDeactivated === true) continue
      name = o.name ?? o.schema
    }
    if (typeof name !== 'string') continue
    const trimmed = name.trim()
    if (trimmed && !result.includes(trimmed)) result.push(trimmed)
  }
  return result
}

async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; data: unknown }> {
  const res = await fetch(url, init)
  if (!res.ok) return { status: res.status, data: null }
  return { status: res.status, data: await res.json() }
}

export async function fetchSchemaList(
  baseUrl: string,
  trustSelfSigned: boolean,
  signal?: AbortSignal
): Promise<string[]> {
  const base = normalizeBaseUrl(baseUrl)
  if (!base) return []
  const isElectron = typeof window !== 'undefined' && 'process' in window

  try {
    if (!isElectron && import.meta.env.DEV) {
      const proxied = await fetchJson('/api/svws/schemas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: base, trustSelfSigned }),
        signal,
      })
      if (proxied.status !== 404 && proxied.status !== 405) return parseSchemaList(proxied.data)
    }
    const direct = await fetchJson(`${base}/config/db/schemata`, {
      headers: { Accept: 'application/json' },
      signal,
    })
    return parseSchemaList(direct.data)
  } catch {
    return []
  }
}
