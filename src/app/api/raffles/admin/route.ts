import { connection } from "next/server"
import { canAccessRaffleAdminRequest } from "@/lib/raffles/admin-auth"
import { mapRaffleRow, mapTicketRow } from "@/lib/raffles/mappers"
import { raffleAdminDb } from "@/lib/raffles/supabase"
import { clampWinnersCount, normalizeWinnersForSave, parseRaffleWinners } from "@/lib/raffles/winners"
import { formatRaffleNumberLabel, isRaffleStatus, type RaffleWinnerEntry } from "@/types/raffle"

const TICKET_BATCH = 500

async function pauseOtherActiveRaffles(db: NonNullable<ReturnType<typeof raffleAdminDb>>, exceptId?: string) {
  let query = db.from("raffles").update({ status: "paused" }).eq("status", "active")
  if (exceptId) query = query.neq("id", exceptId)
  const { error } = await query
  if (error) throw new Error(error.message)
}

export async function GET(request: Request) {
  await connection()
  if (!(await canAccessRaffleAdminRequest(request))) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401 })
  }

  const db = raffleAdminDb()
  if (!db) {
    return Response.json({ ok: false, error: "Servidor sin configurar Supabase." }, { status: 500 })
  }

  const { data: raffleRows, error: raffleError } = await db
    .from("raffles")
    .select("*")
    .order("created_at", { ascending: false })

  if (raffleError) {
    return Response.json({ ok: false, error: raffleError.message }, { status: 500 })
  }

  const { data: ticketRows, error: ticketError } = await db
    .from("raffle_tickets")
    .select("*")
    .order("raffle_id", { ascending: false })
    .order("number_label", { ascending: true })

  if (ticketError) {
    return Response.json({ ok: false, error: ticketError.message }, { status: 500 })
  }

  return Response.json({
    ok: true,
    raffles: (raffleRows ?? []).map((row) => mapRaffleRow(row as Record<string, unknown>)),
    tickets: (ticketRows ?? []).map((row) => mapTicketRow(row as Record<string, unknown>)),
  })
}

type AdminBody = {
  action?: string
  title?: string
  description?: string
  image_url?: string
  banner_bg_url?: string
  ticket_price?: number
  total_numbers?: number
  alias_transferencia?: string
  whatsapp_number?: string
  draw_date?: string
  status?: string
  winning_number?: string | null
  raffleId?: string
  id?: string
  ticketIds?: string[]
  show_winners_banner?: boolean
  winners_count?: number
  winners?: RaffleWinnerEntry[]
}

export async function POST(request: Request) {
  await connection()
  if (!(await canAccessRaffleAdminRequest(request))) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401 })
  }

  const db = raffleAdminDb()
  if (!db) {
    return Response.json({ ok: false, error: "Servidor sin configurar Supabase." }, { status: 500 })
  }

  let body: AdminBody
  try {
    body = (await request.json()) as AdminBody
  } catch {
    return Response.json({ ok: false, error: "JSON inválido." }, { status: 400 })
  }

  const action = body.action?.trim()
  if (!action) {
    return Response.json({ ok: false, error: "Falta action." }, { status: 400 })
  }

  try {
    if (action === "create") {
      const title = body.title?.trim() ?? ""
      const ticketPrice = body.ticket_price
      const totalNumbers = body.total_numbers
      if (!title || typeof ticketPrice !== "number" || typeof totalNumbers !== "number") {
        return Response.json(
          { ok: false, error: "Faltan title, ticket_price o total_numbers." },
          { status: 400 }
        )
      }
      if (totalNumbers < 1 || totalNumbers > 10000) {
        return Response.json({ ok: false, error: "total_numbers debe estar entre 1 y 10000." }, { status: 400 })
      }

      const status = body.status?.trim() ?? "active"
      if (!isRaffleStatus(status)) {
        return Response.json({ ok: false, error: "status inválido." }, { status: 400 })
      }

      const drawDate = body.draw_date?.trim()
      if (!drawDate) {
        return Response.json({ ok: false, error: "Falta draw_date." }, { status: 400 })
      }

      if (status === "active") {
        await pauseOtherActiveRaffles(db)
      }

      const winnersCount = clampWinnersCount(body.winners_count)
      const winners = normalizeWinnersForSave(body.winners ?? [], winnersCount)

      const { data: inserted, error: insertError } = await db
        .from("raffles")
        .insert({
          title,
          description: body.description?.trim() ?? "",
          image_url: body.image_url?.trim() ?? "",
          banner_bg_url: body.banner_bg_url?.trim() ?? "",
          ticket_price: ticketPrice,
          total_numbers: totalNumbers,
          alias_transferencia: body.alias_transferencia?.trim() ?? "",
          whatsapp_number: body.whatsapp_number?.trim() ?? "",
          draw_date: drawDate,
          status,
          winners_count: winnersCount,
          winners,
        })
        .select("*")
        .single()

      if (insertError || !inserted) {
        return Response.json(
          { ok: false, error: insertError?.message ?? "No se pudo crear el sorteo." },
          { status: 500 }
        )
      }

      const raffleId = String(inserted.id)
      const ticketRows: { raffle_id: string; number_label: string; status: "available" }[] = []
      for (let index = 0; index < totalNumbers; index += 1) {
        ticketRows.push({
          raffle_id: raffleId,
          number_label: formatRaffleNumberLabel(index, totalNumbers),
          status: "available",
        })
      }

      for (let offset = 0; offset < ticketRows.length; offset += TICKET_BATCH) {
        const chunk = ticketRows.slice(offset, offset + TICKET_BATCH)
        const { error: ticketsError } = await db.from("raffle_tickets").insert(chunk)
        if (ticketsError) {
          await db.from("raffles").delete().eq("id", raffleId)
          return Response.json({ ok: false, error: ticketsError.message }, { status: 500 })
        }
      }

      return Response.json({
        ok: true,
        raffle: mapRaffleRow(inserted as Record<string, unknown>),
        ticketsCreated: totalNumbers,
      })
    }

    if (action === "update_raffle") {
      const raffleId = (body.raffleId ?? body.id)?.trim()
      if (!raffleId) {
        return Response.json({ ok: false, error: "Falta raffleId." }, { status: 400 })
      }

      const patch: Record<string, unknown> = {}
      if (body.title !== undefined) patch.title = body.title.trim()
      if (body.description !== undefined) patch.description = body.description.trim()
      if (body.image_url !== undefined) patch.image_url = body.image_url.trim()
      if (body.banner_bg_url !== undefined) patch.banner_bg_url = body.banner_bg_url.trim()
      if (body.ticket_price !== undefined) patch.ticket_price = body.ticket_price
      if (body.total_numbers !== undefined) patch.total_numbers = body.total_numbers
      if (body.alias_transferencia !== undefined) patch.alias_transferencia = body.alias_transferencia.trim()
      if (body.whatsapp_number !== undefined) patch.whatsapp_number = body.whatsapp_number.trim()
      if (body.draw_date !== undefined) patch.draw_date = body.draw_date.trim()
      if (body.winning_number !== undefined) {
        patch.winning_number = body.winning_number === null ? null : String(body.winning_number).trim()
      }
      if (body.show_winners_banner !== undefined) {
        patch.show_winners_banner = Boolean(body.show_winners_banner)
      }

      if (body.winners !== undefined || body.winners_count !== undefined) {
        const { data: currentRaffle } = await db
          .from("raffles")
          .select("winners, winners_count")
          .eq("id", raffleId)
          .maybeSingle()

        const winnersCount = clampWinnersCount(
          body.winners_count ?? (currentRaffle as { winners_count?: number } | null)?.winners_count
        )
        patch.winners_count = winnersCount

        const source = body.winners ?? parseRaffleWinners((currentRaffle as { winners?: unknown } | null)?.winners)
        patch.winners = normalizeWinnersForSave(source, winnersCount)
      }

      if (body.status !== undefined) {
        const status = body.status.trim()
        if (!isRaffleStatus(status)) {
          return Response.json({ ok: false, error: "status inválido." }, { status: 400 })
        }
        if (status === "active") {
          await pauseOtherActiveRaffles(db, raffleId)
        }
        patch.status = status
      }

      if (Object.keys(patch).length === 0) {
        return Response.json({ ok: false, error: "No hay campos para actualizar." }, { status: 400 })
      }

      const { data: updated, error: updateError } = await db
        .from("raffles")
        .update(patch)
        .eq("id", raffleId)
        .select("*")
        .maybeSingle()

      if (updateError) {
        return Response.json({ ok: false, error: updateError.message }, { status: 500 })
      }
      if (!updated) {
        return Response.json({ ok: false, error: "Sorteo no encontrado." }, { status: 404 })
      }

      return Response.json({ ok: true, raffle: mapRaffleRow(updated as Record<string, unknown>) })
    }

    if (action === "confirm_payment") {
      const ticketIds = Array.isArray(body.ticketIds) ? body.ticketIds.filter(Boolean) : []
      if (ticketIds.length < 1) {
        return Response.json({ ok: false, error: "Falta ticketIds." }, { status: 400 })
      }

      const paidAt = new Date().toISOString()
      const { data: paid, error: payError } = await db
        .from("raffle_tickets")
        .update({ status: "paid", paid_at: paidAt })
        .in("id", ticketIds)
        .select("id")

      if (payError) {
        return Response.json({ ok: false, error: payError.message }, { status: 500 })
      }

      return Response.json({ ok: true, updatedIds: (paid ?? []).map((row) => String(row.id)) })
    }

    if (action === "release_tickets") {
      const ticketIds = Array.isArray(body.ticketIds) ? body.ticketIds.filter(Boolean) : []
      if (ticketIds.length < 1) {
        return Response.json({ ok: false, error: "Falta ticketIds." }, { status: 400 })
      }

      const { data: released, error: releaseError } = await db
        .from("raffle_tickets")
        .update({
          status: "available",
          buyer_name: null,
          buyer_phone: null,
          reserved_at: null,
          paid_at: null,
        })
        .in("id", ticketIds)
        .select("id")

      if (releaseError) {
        return Response.json({ ok: false, error: releaseError.message }, { status: 500 })
      }

      return Response.json({ ok: true, updatedIds: (released ?? []).map((row) => String(row.id)) })
    }

    return Response.json({ ok: false, error: `Acción desconocida: ${action}` }, { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno."
    return Response.json({ ok: false, error: message }, { status: 500 })
  }
}