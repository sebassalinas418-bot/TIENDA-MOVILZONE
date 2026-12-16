export const RAFFLE_STATUSES = ["active", "paused", "finished"] as const
export type RaffleStatus = (typeof RAFFLE_STATUSES)[number]

export type RaffleWinnerPlace = 1 | 2 | 3

export type RaffleWinnerEntry = {
  place: RaffleWinnerPlace
  number_label: string
  winner_name: string
  prize_title: string
  prize_image_url: string
  /** Texto opcional del premio; si falta en 1°, se usa `raffle.description`. */
  prize_description: string
  delivered: boolean
}

export const RAFFLE_TICKET_STATUSES = ["available", "reserved", "paid"] as const
export type RaffleTicketStatus = (typeof RAFFLE_TICKET_STATUSES)[number]

export type Raffle = {
  id: string
  title: string
  description: string
  image_url: string
  /** Imagen de fondo opcional para banners públicos del sorteo. */
  banner_bg_url: string
  ticket_price: number
  total_numbers: number
  alias_transferencia: string
  whatsapp_number: string
  draw_date: string
  status: RaffleStatus
  winning_number: string | null
  show_winners_banner: boolean
  winners_count: 1 | 2 | 3
  winners: RaffleWinnerEntry[]
  created_at: string
}

export type RaffleInsert = Omit<Raffle, "id" | "created_at" | "winning_number"> & {
  id?: string
  winning_number?: string | null
  created_at?: string
}

export type RaffleUpdate = Partial<
  Omit<Raffle, "id" | "created_at">
> & {
  id?: never
}

export type RaffleTicket = {
  id: string
  raffle_id: string
  number_label: string
  buyer_name: string | null
  buyer_phone: string | null
  status: RaffleTicketStatus
  reserved_at: string | null
  paid_at: string | null
}

/** Fila segura para grilla pública (`raffle_tickets_public`). */
export type RaffleTicketPublic = Pick<
  RaffleTicket,
  "id" | "raffle_id" | "number_label" | "status" | "reserved_at" | "paid_at"
>

export function raffleNumberPadWidth(totalNumbers: number) {
  if (totalNumbers <= 1) return 1
  return String(totalNumbers - 1).length
}

/** Formatea un índice 0..total_numbers-1 con ceros a la izquierda. */
export function formatRaffleNumberLabel(index: number, totalNumbers: number) {
  const width = raffleNumberPadWidth(totalNumbers)
  const safe = Math.max(0, Math.min(totalNumbers - 1, Math.floor(index)))
  return String(safe).padStart(width, "0")
}

export function isRaffleStatus(value: string): value is RaffleStatus {
  return (RAFFLE_STATUSES as readonly string[]).includes(value)
}

export function isRaffleTicketStatus(value: string): value is RaffleTicketStatus {
  return (RAFFLE_TICKET_STATUSES as readonly string[]).includes(value)
}