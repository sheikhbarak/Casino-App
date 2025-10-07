export async function api(path: string, opts: RequestInit = {}) {
  const res = await fetch(`http://localhost:4000${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}