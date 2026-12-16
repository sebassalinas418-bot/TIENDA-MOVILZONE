import type { RaffleWinnerEntry, RaffleWinnerPlace } from "@/types/raffle"

export type RaffleWinnersCount = 1 | 2 | 3

const PLACES: RaffleWinnerPlace[] = [1, 2, 3]

export function clampWinnersCount(value: unknown): RaffleWinnersCount {
  const numeric = Number(value)
  if (numeric === 2) return 2
  if (numeric === 3) return 3
  return 1
}

export function placesForCount(count: RaffleWinnersCount): RaffleWinnerPlace[] {
  return PLACES.filter((place) => place <= count)
}

function emptyWinnerEntry(place: RaffleWinnerPlace): RaffleWinnerEntry {
  return {
    place,
    number_label: "",
    winner_name: "",
    prize_title: "",
    prize_image_url: "",
    prize_description: "",
    delivered: false,
  }
}

export function emptyWinnersPodium(): RaffleWinnerEntry[] {
  return PLACES.map((place) => emptyWinnerEntry(place))
}

export function parseRaffleWinners(value: unknown): RaffleWinnerEntry[] {
  if (!Array.isArray(value)) return emptyWinnersPodium()
  const byPlace = new Map<RaffleWinnerPlace, RaffleWinnerEntry>()
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue
    const row = raw as Record<string, unknown>
    const place = Number(row.place)
    if (place !== 1 && place !== 2 && place !== 3) continue
    byPlace.set(place, {
      place,
      number_label: String(row.number_label ?? "").trim(),
      winner_name: String(row.winner_name ?? "").trim(),
      prize_title: String(row.prize_title ?? "").trim(),
      prize_image_url: String(row.prize_image_url ?? "").trim(),
      prize_description: String(row.prize_description ?? row.description ?? "").trim(),
      delivered: row.delivered === true,
    })
  }
  return PLACES.map((place) => byPlace.get(place) ?? emptyWinnerEntry(place))
}

export function trimWinnersForSave(
  winners: RaffleWinnerEntry[],
  count: RaffleWinnersCount
): RaffleWinnerEntry[] {
  const parsed = parseRaffleWinners(winners)
  return placesForCount(count).map((place) => parsed.find((entry) => entry.place === place) ?? emptyWinnerEntry(place))
}

export function winnerEntryHasPrize(entry: RaffleWinnerEntry) {
  return Boolean(entry.prize_title.trim() || entry.prize_image_url.trim())
}

export function winnerEntryHasWinner(entry: RaffleWinnerEntry) {
  return Boolean(entry.winner_name.trim() || entry.number_label.trim())
}

export function winnersPodiumHasEntry(winners: RaffleWinnerEntry[], count: RaffleWinnersCount) {
  return placesForCount(count).some((place) => {
    const entry = winners.find((item) => item.place === place)
    return entry ? winnerEntryHasWinner(entry) : false
  })
}

export function winnersPodiumPublicReady(
  showBanner: boolean,
  status: string,
  winners: RaffleWinnerEntry[],
  winnersCount: RaffleWinnersCount
) {
  return (
    showBanner &&
    status === "finished" &&
    winnersPodiumHasEntry(winners, winnersCount)
  )
}

export function normalizeWinnersForSave(
  winners: RaffleWinnerEntry[],
  count: RaffleWinnersCount
): RaffleWinnerEntry[] {
  return trimWinnersForSave(winners, count)
}