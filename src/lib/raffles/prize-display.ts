import {
  clampWinnersCount,
  placesForCount,
  winnerEntryHasPrize,
  winnerEntryHasWinner,
  type RaffleWinnersCount,
} from "@/lib/raffles/winners"
import type { Raffle, RaffleWinnerEntry, RaffleWinnerPlace } from "@/types/raffle"

export type RafflePrizeCard = {
  place: RaffleWinnerPlace
  title: string
  description: string
  imageUrl: string | null
  podiumLabel: string
}

const LABELS: Record<RaffleWinnerPlace, string> = {
  1: "1° PREMIO",
  2: "2° PREMIO",
  3: "3° PREMIO",
}

export function raffleWinnerByPlace(raffle: Raffle, place: RaffleWinnerPlace): RaffleWinnerEntry {
  return (
    raffle.winners.find((entry) => entry.place === place) ?? {
      place,
      number_label: "",
      winner_name: "",
      prize_title: "",
      prize_image_url: "",
      prize_description: "",
      delivered: false,
    }
  )
}

export function prizeDisplayTitle(raffle: Raffle, place: RaffleWinnerPlace) {
  const entry = raffleWinnerByPlace(raffle, place)
  const fromPrize = entry.prize_title.trim()
  if (fromPrize && fromPrize !== entry.number_label.trim()) return fromPrize
  if (place === 1) return raffle.title.trim()
  return fromPrize
}

/** Subtítulo bajo el ganador (evita mostrar solo el número como “premio”). */
export function winnerPrizeSubtitle(raffle: Raffle, entry: RaffleWinnerEntry) {
  const title = prizeDisplayTitle(raffle, entry.place)
  if (title && title !== entry.number_label.trim()) return title
  const fromDesc = entry.prize_description.trim() || raffle.description.trim()
  if (fromDesc) return fromDesc
  return raffle.title.trim()
}

export function prizeDisplayDescription(raffle: Raffle, place: RaffleWinnerPlace) {
  if (place !== 1) return ""
  const entry = raffleWinnerByPlace(raffle, place)
  return entry.prize_description.trim() || raffle.description.trim()
}

export function raffleWinnersCount(raffle: Raffle): RaffleWinnersCount {
  return clampWinnersCount(raffle.winners_count)
}

export function prizeImageForPlace(raffle: Raffle, place: RaffleWinnerPlace): string | null {
  const entry = raffleWinnerByPlace(raffle, place)
  if (entry.prize_image_url.trim()) return entry.prize_image_url.trim()
  if (place === 1 && raffle.image_url?.trim()) return raffle.image_url.trim()
  return null
}

export function activeRafflePrizeCards(raffle: Raffle): RafflePrizeCard[] {
  const count = raffleWinnersCount(raffle)
  return placesForCount(count)
    .map((place) => {
      const title = prizeDisplayTitle(raffle, place)
      const imageUrl = prizeImageForPlace(raffle, place)
      if (!title && !imageUrl) return null
      return {
        place,
        title,
        description: prizeDisplayDescription(raffle, place),
        imageUrl,
        podiumLabel: count === 1 && place === 1 ? "1° PREMIO · GRAN PREMIO" : LABELS[place],
      }
    })
    .filter((card): card is RafflePrizeCard => card !== null)
}

export function finishedWinnerCards(raffle: Raffle): RaffleWinnerEntry[] {
  const count = raffleWinnersCount(raffle)
  return placesForCount(count).filter((place) => {
    const entry = raffleWinnerByPlace(raffle, place)
    return winnerEntryHasWinner(entry)
  }).map((place) => raffleWinnerByPlace(raffle, place))
}

/** Tarjeta de podio para banner de ganadores (solo foto + etiqueta de puesto). */
export function winnerPodiumPrizeCard(raffle: Raffle, entry: RaffleWinnerEntry): RafflePrizeCard {
  const count = raffleWinnersCount(raffle)
  const label =
    entry.place === 1
      ? "1° PUESTO · GRAN PREMIO"
      : entry.place === 2
        ? "2° PUESTO"
        : "3° PUESTO"
  return {
    place: entry.place,
    title: "",
    description: "",
    imageUrl: prizeImageForPlace(raffle, entry.place),
    podiumLabel: count === 1 && entry.place === 1 ? "1° PUESTO · GRAN PREMIO" : label,
  }
}

export function podiumGridClass(count: RaffleWinnersCount) {
  if (count === 1) return "grid grid-cols-1 justify-items-center gap-4"
  if (count === 2) return "grid grid-cols-1 justify-items-center gap-4 sm:grid-cols-2 sm:max-w-3xl sm:mx-auto"
  return "grid grid-cols-1 items-end gap-4 lg:grid-cols-3"
}

export function formatRaffleDrawDatePromo(iso: string) {
  if (!iso) return "Fecha a confirmar"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const day = date.getDate()
  const month = new Intl.DateTimeFormat("es-AR", { month: "long" }).format(date)
  const monthCap = month.charAt(0).toUpperCase() + month.slice(1)
  return `Sortea el ${day} de ${monthCap}`
}