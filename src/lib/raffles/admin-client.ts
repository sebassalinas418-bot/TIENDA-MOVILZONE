import type { Raffle, RaffleTicket } from "@/types/raffle"

export type RaffleAdminGetResponse = {
  ok: boolean
  raffles: Raffle[]
  tickets: RaffleTicket[]
  error?: string
}

export async function fetchRaffleAdmin(): Promise<RaffleAdminGetResponse> {
  const response = await fetch("/api/raffles/admin", { credentials: "include", cache: "no-store" })
  return (await response.json()) as RaffleAdminGetResponse
}

export async function postRaffleAdmin(body: Record<string, unknown>) {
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