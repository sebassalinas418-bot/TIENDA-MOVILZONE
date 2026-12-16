import { clampWinnersCount, parseRaffleWinners } from "@/lib/raffles/winners"
import type { Raffle, RaffleTicket, RaffleTicketPublic } from "@/types/raffle"

export function mapRaffleRow(row: Record<string, unknown>): Raffle {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    image_url: String(row.image_url ?? ""),
    banner_bg_url: row.banner_bg_url ? String(row.banner_bg_url) : "",
    ticket_price: Number(row.ticket_price ?? 0),
    total_numbers: Number(row.total_numbers ?? 0),
    alias_transferencia: String(row.alias_transferencia ?? ""),
    whatsapp_number: String(row.whatsapp_number ?? ""),
    draw_date: String(row.draw_date ?? ""),
    status: row.status as Raffle["status"],
    winning_number: row.winning_number ? String(row.winning_number) : null,
    show_winners_banner: row.show_winners_banner !== false,
    winners_count: clampWinnersCount(row.winners_count),
    winners: parseRaffleWinners(row.winners),
    created_at: String(row.created_at ?? ""),
  }
}

export function mapTicketRow(row: Record<string, unknown>): RaffleTicket {
  return {
    id: String(row.id),
    raffle_id: String(row.raffle_id),
    number_label: String(row.number_label),
    buyer_name: row.buyer_name ? String(row.buyer_name) : null,
    buyer_phone: row.buyer_phone ? String(row.buyer_phone) : null,
    status: row.status as RaffleTicket["status"],
    reserved_at: row.reserved_at ? String(row.reserved_at) : null,
    paid_at: row.paid_at ? String(row.paid_at) : null,
  }
}

export function mapTicketPublicRow(row: Record<string, unknown>): RaffleTicketPublic {
  return {
    id: String(row.id),
    raffle_id: String(row.raffle_id),
    number_label: String(row.number_label),
    status: row.status as RaffleTicketPublic["status"],
    reserved_at: row.reserved_at ? String(row.reserved_at) : null,
    paid_at: row.paid_at ? String(row.paid_at) : null,
  }
}