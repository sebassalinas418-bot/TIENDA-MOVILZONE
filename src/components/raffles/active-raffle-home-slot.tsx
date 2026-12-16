"use client"

import { useEffect, useState } from "react"
import { ActiveRaffleBanner } from "@/components/raffles/ActiveRaffleBanner"
import type { Raffle } from "@/types/raffle"

type ActivePayload = {
  ok: boolean
  raffle: Raffle | null
}

/** Home: banner publicitario solo con sorteo `active`. */
export function ActiveRaffleHomeSlot() {
  const [active, setActive] = useState<Raffle | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await fetch("/api/raffles/active", { cache: "no-store" })
        const data = (await response.json()) as ActivePayload
        if (cancelled || !data.ok) return
        if (data.raffle?.status === "active") {
          setActive(data.raffle)
        } else {
          setActive(null)
        }
      } catch {
        if (!cancelled) setActive(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (!active) return null
  return <ActiveRaffleBanner raffle={active} />
}