import { isAdminAccess, readDevAdmin, readSession, syncStoreSessionCookie } from "@/lib/session"
import { readTallerToken } from "@/services/taller-gestio/browser"
import type { Raffle, RaffleTicket } from "@/types/raffle"

/** Asegura cookie httpOnly para APIs admin (mismo criterio que el panel). */
export async function ensureStoreAdminCookie() {
  if (typeof window === "undefined") return
  const session = readSession()
  if (!session || !isAdminAccess(session, readDevAdmin())) return

  const tallerToken = readTallerToken()
  if (tallerToken) {
    await syncStoreSessionCookie({
      email: session.email,
      name: session.name,
      tallerToken,
    })
    return
  }

  await syncStoreSessionCookie({
    email: session.email,
    name: session.name,
    reassertListedAdmin: true,
  })
}

export type RaffleAdminGetResponse = {
  ok: boolean
  raffles: Raffle[]
  tickets: RaffleTicket[]
  error?: string
}

export async function fetchRaffleAdmin(): Promise<RaffleAdminGetResponse> {
  await ensureStoreAdminCookie()
  const response = await fetch("/api/raffles/admin", { credentials: "include", cache: "no-store" })
  return (await response.json()) as RaffleAdminGetResponse
}

export async function postRaffleAdmin(body: Record<string, unknown>) {
  await ensureStoreAdminCookie()
  const response = await fetch("/api/raffles/admin", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = (await response.json()) as { ok: boolean; error?: string }
  if (!response.ok || !data.ok) {
    throw new Error(data.error ?? "No se pudo completar la acción.")
  }
  return data
}

export function toDatetimeLocalValue(iso: string) {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function datetimeLocalToIso(value: string) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString()
}

export function formatRaffleWhen(iso: string | null) {
  if (!iso) return "—"
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso))
}

export function whatsAppChatHref(phone: string | null) {
  if (!phone?.trim()) return null
  const digits = phone.replace(/\D/g, "")
  if (!digits) return null
  return `https://wa.me/${digits}`
}