import { connection } from "next/server"
import { mapRaffleRow, mapTicketPublicRow } from "@/lib/raffles/mappers"
import { winnersPodiumPublicReady } from "@/lib/raffles/winners"
import { rafflePublicDb } from "@/lib/raffles/supabase"
import type { Raffle } from "@/types/raffle"

async function loadLatestFinishedBannerRaffle(
  db: NonNullable<ReturnType<typeof rafflePublicDb>>
): Promise<Raffle | null> {
  const { data: rows, error } = await db
    .from("raffles")
    .select("*")
    .eq("status", "finished")
    .eq("show_winners_banner", true)
    .order("draw_date", { ascending: false })
    .limit(5)

  if (error || !rows?.length) return null

  for (const row of rows) {
    const raffle = mapRaffleRow(row as Record<string, unknown>)
    if (
      winnersPodiumPublicReady(
        raffle.show_winners_banner,
        raffle.status,
        raffle.winners,
        raffle.winners_count
      )
    ) {
      return raffle
    }
  }
  return null
}

export async function GET() {
  await connection()
  const db = rafflePublicDb()
  if (!db) {
    return Response.json({ ok: false, error: "Servidor sin configurar Supabase." }, { status: 500 })
  }

  const latestFinishedRaffle = await loadLatestFinishedBannerRaffle(db)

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
    return Response.json({ ok: true, raffle: null, tickets: [], latestFinishedRaffle })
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

  return Response.json({ ok: true, raffle, tickets, latestFinishedRaffle })
}