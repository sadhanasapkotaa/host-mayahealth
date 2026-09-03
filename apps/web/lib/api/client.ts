import type { ApiError } from "@/types"

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"
let refreshPromise: Promise<boolean> | null = null

export const tokenStore = {
  get access() { return typeof window === "undefined" ? null : sessionStorage.getItem("maya_access") },
  get refresh() { return typeof window === "undefined" ? null : sessionStorage.getItem("maya_refresh") },
  set(access: string, refresh?: string) { sessionStorage.setItem("maya_access", access); if (refresh) sessionStorage.setItem("maya_refresh", refresh) },
  clear() { sessionStorage.removeItem("maya_access"); sessionStorage.removeItem("maya_refresh"); sessionStorage.removeItem("maya_member") },
}

function message(error: ApiError) { return Array.isArray(error.message) ? error.message[0] : error.message ?? "Something went wrong" }
async function refresh() {
  if (!tokenStore.refresh) return false
  if (!refreshPromise) refreshPromise = fetch(`${API_URL}/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: tokenStore.refresh }) }).then(async response => { if (!response.ok) return false; const data = await response.json(); tokenStore.set(data.accessToken, data.refreshToken); return true }).catch(() => false).finally(() => { refreshPromise = null })
  return refreshPromise
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers); headers.set("Content-Type", "application/json"); if (tokenStore.access) headers.set("Authorization", `Bearer ${tokenStore.access}`)
  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (response.status === 401 && retry && await refresh()) return api<T>(path, options, false)
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(message(data)); return data as T
}

export async function logout() { if (tokenStore.refresh) await api("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken: tokenStore.refresh }) }, false).catch(() => null); tokenStore.clear() }
