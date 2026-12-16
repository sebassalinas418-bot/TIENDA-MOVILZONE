import { connection } from "next/server"
import { mapRaffleRow, mapTicketPublicRow } from "@/lib/raffles/mappers"
import { rafflePublicDb } from "@/lib/raffles/supabase"

export async function GET() {
  await connection()
  const db = rafflePublicDb()
  if (!db) {
    return Response.json({ ok: false, error: "Servidor sin configurar Supabase." }, { status: 500 })
  }

  const { data: raffleRow, error: raffleError } = await db
    .from("raffles")
    .select("*")
    .eq("status", "active")
    .order("draw_date", { ascending: true })
    .limit(1)
    .maybeSingle()

  if (raffleError) {
    return Response.json({ ok: false, error: raffleError.message }, { status: 500 })
  }

  if (!raffleRow) {
    return Response.json({ ok: true, raffle: null, tickets: [] })
  }

  const raffle = mapRaffleRow(raffleRow as Record<string, unknown>)

  const { data: ticketRows, error: ticketsError } = await db
    .from("raffle_tickets_public")
    .select("*")
    .eq("raffle_id", raffle.id)
    .order("number_label", { ascending: true })

  if (ticketsError) {
    return Response.json({ ok: false, error: ticketsError.message }, { status: 500 })
  }

  const tickets = (ticketRows ?? []).map((row) =>
    mapTicketPublicRow(row as Record<string, unknown>)
  )

  return Response.json({ ok: true, raffle, tickets })
}