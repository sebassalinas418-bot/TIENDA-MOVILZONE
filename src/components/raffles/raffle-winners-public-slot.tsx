"use client"

import { useEffect, useState } from "react"
import { WinnersPodiumBanner } from "@/components/raffles/WinnersPodiumBanner"
import { winnersPodiumPublicReady } from "@/lib/raffles/winners"
import type { Raffle } from "@/types/raffle"

type ActivePayload = {
  ok: boolean
  raffle: Raffle | null
  latestFinishedRaffle?: Raffle | null
}

type Props = {
  /** En Home: ocultar si hay sorteo activo. En /sorteo: mismo criterio. */
  hideWhenActiveRaffle?: boolean
  className?: string
}

export function RaffleWinnersPublicSlot({ hideWhenActiveRaffle = true, className }: Props) {
  const [finished, setFinished] = useState<Raffle | null>(null)
  const [hasActive, setHasActive] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await fetch("/api/raffles/active", { cache: "no-store" })
        const data = (await response.json()) as ActivePayload
        if (cancelled || !data.ok) return
        setHasActive(Boolean(data.raffle))
        const candidate = data.latestFinishedRaffle ?? null
        if (
          candidate &&
          winnersPodiumPublicReady(
            candidate.show_winners_banner,
            candidate.status,
            candidate.winners,
            candidate.winners_count
          )
        ) {
          setFinished(candidate)
        } else {
          setFinished(null)
        }
      } catch {
        if (!cancelled) setFinished(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (hideWhenActiveRaffle && hasActive) return null
  if (!finished) return null

  return (
    <div className={className}>
      <WinnersPodiumBanner raffle={finished} />
    </div>
  )
}