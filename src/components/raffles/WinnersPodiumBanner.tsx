"use client"

import Link from "next/link"
import { useStoreConfig } from "@/config/store-config"
import { RaffleBannerFrame } from "@/components/raffles/raffle-banner-frame"
import { RafflePrizePodiumCard } from "@/components/raffles/raffle-prize-podium"
import {
  finishedWinnerCards,
  raffleWinnersCount,
  winnerPodiumPrizeCard,
  winnerPrizeSubtitle,
} from "@/lib/raffles/prize-display"
import type { Raffle, RaffleWinnerEntry } from "@/types/raffle"

const CYAN = "#00e5ff"
const GOLD = "#f5c542"

type WinnersPodiumBannerProps = {
  raffle: Pick<
    Raffle,
    "title" | "description" | "image_url" | "banner_bg_url" | "winners" | "winners_count"
  >
}

export function WinnersPodiumBanner({ raffle }: WinnersPodiumBannerProps) {
  const full = raffle as Raffle
  const { config } = useStoreConfig()
  const count = raffleWinnersCount(full)
  const winners = finishedWinnerCards(full)
  const byPlace = new Map(winners.map((entry) => [entry.place, entry]))

  if (winners.length < 1) return null

  const podiumLayout =
    count === 3
      ? "mt-6 grid grid-cols-1 items-end justify-items-center gap-4 sm:grid-cols-3 sm:gap-5 lg:mx-auto lg:max-w-4xl"
      : count === 2
        ? "mt-6 grid grid-cols-1 items-end justify-items-center gap-4 sm:grid-cols-2 sm:gap-6 lg:mx-auto lg:max-w-2xl"
        : "mt-6 flex justify-center"

  const defaultBackground =
    "radial-gradient(ellipse 85% 50% at 50% -20%, rgba(0,229,255,0.14) 0%, transparent 48%), linear-gradient(165deg, #040812 0%, #0a1424 50%, #050a12 100%)"

  return (
    <section className="relative mx-auto w-full max-w-5xl px-3 py-3 sm:px-5 sm:py-4">
      <RaffleBannerFrame
        bannerBgUrl={full.banner_bg_url}
        className="rounded-2xl border px-4 py-5 sm:rounded-[1.35rem] sm:px-6 sm:py-6"
        style={{
          borderColor: `${CYAN}cc`,
          boxShadow: "0 0 28px rgba(0,229,255,0.2)",
        }}
        defaultBackground={defaultBackground}
      >
        <FestiveBackdrop />

        <header className="relative z-10 text-center">
          <h2 className="text-xl font-black leading-tight sm:text-2xl">
            <span className="text-white">🏆 ¡TENEMOS </span>
            <span className="text-[#00e5ff]">GANADORES!</span>
            <span className="text-white"> 🎉</span>
          </h2>
          <p className="mt-1.5 line-clamp-2 text-xs font-medium text-white/80 sm:text-sm">
            {raffle.title} · ¡Felicitaciones! 🎊
          </p>
        </header>

        <div className={`relative z-10 ${podiumLayout}`}>
          {count === 3 ? (
            <>
              <WinnerColumn raffle={full} entry={byPlace.get(2)} variant="silver" />
              <WinnerColumn raffle={full} entry={byPlace.get(1)} variant="gold" featured />
              <WinnerColumn raffle={full} entry={byPlace.get(3)} variant="bronze" />
            </>
          ) : count === 2 ? (
            <>
              <WinnerColumn raffle={full} entry={byPlace.get(1)} variant="gold" featured />
              <WinnerColumn raffle={full} entry={byPlace.get(2)} variant="silver" />
            </>
          ) : (
            <WinnerColumn raffle={full} entry={byPlace.get(1)} variant="gold" featured />
          )}
        </div>

        <footer className="relative z-10 mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pt-5">
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-sm font-bold text-white sm:text-base">¿Querés participar en el próximo sorteo?</p>
            <p className="mt-1 text-[11px] leading-snug text-white/60 sm:text-xs">
              Reservá números · Instagram{" "}
              <span className="text-[#00e5ff]">@{config.instagram}</span>
            </p>
          </div>
          <div className="flex flex-col items-center sm:items-end">
            <Link
              href="/sorteo"
              className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-center text-xs font-black text-[#0a0f18] shadow-[0_0_20px_rgba(0,229,255,0.38)] sm:text-sm"
              style={{
                background: `linear-gradient(135deg, ${CYAN} 0%, #7df9ff 50%, ${GOLD} 100%)`,
              }}
            >
              👉 ENTRAR AL SORTEO
            </Link>
            <Link
              href="/sorteo"
              className="mt-1 text-[10px] font-semibold text-white/75 hover:underline"
            >
              Ver activo 🎟️
            </Link>
          </div>
        </footer>
      </RaffleBannerFrame>
    </section>
  )
}

function WinnerColumn({
  raffle,
  entry,
  variant,
  featured,
}: {
  raffle: Raffle
  entry?: RaffleWinnerEntry
  variant: "gold" | "silver" | "bronze"
  featured?: boolean
}) {
  if (!entry) return null

  const prizeLine = winnerPrizeSubtitle(raffle, entry)
  const card = winnerPodiumPrizeCard(raffle, entry)

  return (
    <div className="w-[10.5rem] shrink-0 sm:w-[11.5rem]">
      <RafflePrizePodiumCard card={card} variant={variant} featured={featured} size="compact" />
      <p className="mt-2 text-center text-xs font-black leading-tight text-white sm:text-sm">
        {entry.winner_name?.trim() || "Ganador"}
        {entry.number_label ? <span className="text-white/85"> (N° {entry.number_label})</span> : null}
      </p>
      {prizeLine ? (
        <p className="mt-0.5 line-clamp-2 text-center text-[9px] leading-snug text-white/55 sm:text-[10px]">
          {prizeLine}
        </p>
      ) : null}
      {entry.delivered ? (
        <span className="mx-auto mt-1.5 flex w-fit items-center rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-black text-white">
          ¡ENTREGADO! 📦
        </span>
      ) : (
        <span className="mx-auto mt-1.5 flex w-fit rounded-full border border-white/25 px-2 py-0.5 text-[9px] font-bold text-white/55">
          PENDIENTE
        </span>
      )}
    </div>
  )
}

function FestiveBackdrop() {
  const pieces = Array.from({ length: 18 }, (_, index) => index)
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-50" aria-hidden>
      {pieces.map((index) => (
        <span
          key={index}
          className="absolute block rounded-sm motion-safe:animate-[confetti-fall_7s_linear_infinite]"
          style={{
            left: `${(index * 23) % 100}%`,
            top: `${-5 - (index % 4) * 5}%`,
            width: 3,
            height: 5,
            backgroundColor: index % 3 === 0 ? GOLD : index % 3 === 1 ? CYAN : "#fff",
            animationDelay: `${(index % 8) * 0.45}s`,
          }}
        />
      ))}
    </div>
  )
}