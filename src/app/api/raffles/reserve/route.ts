import { connection } from "next/server"
import { mapRaffleRow } from "@/lib/raffles/mappers"
import { normalizeRaffleNumberInputs, whatsAppUrl } from "@/lib/raffles/numbers"
import { raffleAdminDb } from "@/lib/raffles/supabase"

type ReserveBody = {
  raffleId?: string
  numbers?: string[]
  buyerName?: string
  buyerPhone?: string
}

export async function POST(request: Request) {
  await connection()
  const db = raffleAdminDb()
  if (!db) {
    return Response.json({ ok: false, error: "Servidor sin configurar Supabase." }, { status: 500 })
  }

  let body: ReserveBody
  try {
    body = (await request.json()) as ReserveBody
  } catch {
    return Response.json({ ok: false, error: "JSON inválido." }, { status: 400 })
  }

  const raffleId = body.raffleId?.trim()
  const buyerName = body.buyerName?.trim() ?? ""
  const buyerPhone = body.buyerPhone?.trim() ?? ""
  const rawNumbers = Array.isArray(body.numbers) ? body.numbers : []

  if (!raffleId) {
    return Response.json({ ok: false, error: "Falta raffleId." }, { status: 400 })
  }
  if (!buyerName || !buyerPhone) {
    return Response.json({ ok: false, error: "Nombre y teléfono son obligatorios." }, { status: 400 })
  }

  const { data: raffleRow, error: raffleError } = await db
    .from("raffles")
    .select("*")
    .eq("id", raffleId)
    .eq("status", "active")
    .maybeSingle()

  if (raffleError) {
    return Response.json({ ok: false, error: raffleError.message }, { status: 500 })
  }
  if (!raffleRow) {
    return Response.json({ ok: false, error: "No hay sorteo activo con ese id." }, { status: 404 })
  }

  const raffle = mapRaffleRow(raffleRow as Record<string, unknown>)
  const { labels, invalid } = normalizeRaffleNumberInputs(rawNumbers, raffle.total_numbers)

  if (invalid.length > 0) {
    return Response.json(
      { ok: false, error: "Hay números inválidos.", invalidNumbers: invalid },
      { status: 400 }
    )
  }
  if (labels.length < 1) {
    return Response.json({ ok: false, error: "Elegí al menos un número válido." }, { status: 400 })
  }

  const { data: existing, error: existingError } = await db
    .from("raffle_tickets")
    .select("number_label, status")
    .eq("raffle_id", raffleId)
    .in("number_label", labels)

  if (existingError) {
    return Response.json({ ok: false, error: existingError.message }, { status: 500 })
  }

  const taken = (existing ?? [])
    .filter((row) => row.status !== "available")
    .map((row) => String(row.number_label))

  if (taken.length > 0) {
    return Response.json(
      {
        ok: false,
        error: "Uno o más números ya no están disponibles.",
        unavailableNumbers: taken,
      },
      { status: 409 }
    )
  }

  const reservedAt = new Date().toISOString()
  const { data: updated, error: updateError } = await db
    .from("raffle_tickets")
    .update({
      status: "reserved",
      buyer_name: buyerName,
      buyer_phone: buyerPhone,
      reserved_at: reservedAt,
    })
    .eq("raffle_id", raffleId)
    .in("number_label", labels)
    .eq("status", "available")
    .select("number_label")

  if (updateError) {
    return Response.json({ ok: false, error: updateError.message }, { status: 500 })
  }

  const confirmed = (updated ?? []).map((row) => String(row.number_label)).sort()
  if (confirmed.length < labels.length) {
    if (confirmed.length > 0) {
      await db
        .from("raffle_tickets")
        .update({
          status: "available",
          buyer_name: null,
          buyer_phone: null,
          reserved_at: null,
        })
        .eq("raffle_id", raffleId)
        .in("number_label", confirmed)
        .eq("status", "reserved")
        .eq("buyer_phone", buyerPhone)
    }

    const confirmedSet = new Set(confirmed)
    const lost = labels.filter((label) => !confirmedSet.has(label))
    const { data: after } = await db
      .from("raffle_tickets")
      .select("number_label, status")
      .eq("raffle_id", raffleId)
      .in("number_label", lost)

    const unavailableNumbers = lost.filter((label) => {
      const row = (after ?? []).find((item) => item.number_label === label)
      return row && row.status !== "available"
    })

    return Response.json(
      {
        ok: false,
        error: "No se pudieron reservar todos los números (otra persona los tomó).",
        unavailableNumbers: unavailableNumbers.length ? unavailableNumbers : lost,
        partialConfirmed: confirmed,
      },
      { status: 409 }
    )
  }

  const totalAmount = confirmed.length * raffle.ticket_price
  const numbersLine = confirmed.join(", ")
  const message = [
    `Hola, reservé números del sorteo "${raffle.title}".`,
    `Números: ${numbersLine}`,
    `Nombre: ${buyerName}`,
    `Teléfono: ${buyerPhone}`,
    `Total a transferir: $${totalAmount.toFixed(2)}`,
    `Alias: ${raffle.alias_transferencia}`,
    "Adjunto comprobante de transferencia.",
  ].join("\n")

  return Response.json({
    ok: true,
    raffleId,
    numbers: confirmed,
    totalAmount,
    alias_transferencia: raffle.alias_transferencia,
    whatsappUrl: whatsAppUrl(raffle.whatsapp_number, message),
  })
}