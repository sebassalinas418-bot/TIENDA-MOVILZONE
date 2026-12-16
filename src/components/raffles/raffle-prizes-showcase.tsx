"use client"

import {
  activeRafflePrizeCards,
  podiumGridClass,
  raffleWinnersCount,
} from "@/lib/raffles/prize-display"
import { RafflePrizePodiumCard } from "@/components/raffles/raffle-prize-podium"
import type { Raffle } from "@/types/raffle"

export function RafflePrizesShowcase({ raffle }: { raffle: Raffle }) {
  const count = raffleWinnersCount(raffle)
  const cards = new Map(activeRafflePrizeCards(raffle).map((card) => [card.place, card]))
  if (cards.size < 1) return null

  return (
    <div className={`mt-8 ${podiumGridClass(count)}`}>
      {count === 3 ? (
        <>
          {cards.get(2) ? <RafflePrizePodiumCard card={cards.get(2)!} variant="silver" /> : null}
          {cards.get(1) ? <RafflePrizePodiumCard card={cards.get(1)!} variant="gold" featured /> : null}
          {cards.get(3) ? <RafflePrizePodiumCard card={cards.get(3)!} variant="bronze" /> : null}
        </>
      ) : count === 2 ? (
        <>
          {cards.get(1) ? <RafflePrizePodiumCard card={cards.get(1)!} variant="gold" featured /> : null}
          {cards.get(2) ? <RafflePrizePodiumCard card={cards.get(2)!} variant="silver" /> : null}
        </>
      ) : cards.get(1) ? (
        <RafflePrizePodiumCard card={cards.get(1)!} variant="gold" featured />
      ) : null}
    </div>
  )
}