"use client"

import Link from "next/link"
import { useStoreConfig } from "@/config/store-config"
import { RaffleBannerFrame } from "@/components/raffles/raffle-banner-frame"
import { RafflePrizePodiumCard } from "@/components/raffles/raffle-prize-podium"
import {
  activeRafflePrizeCards,
  formatRaffleDrawDatePromo,
  podiumGridClass,
  raffleWinnersCount,
} from "@/lib/raffles/prize-display"
import type { Raffle } from "@/types/raffle"

const CYAN = "#00e5ff"
const GOLD = "#f5c542"

type ActiveRaffleBannerProps = {
  raffle: Raffle
}

export function ActiveRaffleBanner({ raffle }: ActiveRaffleBannerProps) {
  const { config } = useStoreConfig()
  const count = raffleWinnersCount(raffle)
  const cards = new Map(activeRafflePrizeCards(raffle).map((card) => [card.place, card]))
  const priceLabel = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(raffle.ticket_price)
  const instagram = `@${config.instagram}`

  const defaultBackground =
    "radial-gradient(ellipse 90% 55% at 50% -10%, rgba(0,229,255,0.18) 0%, transparent 50%), linear-gradient(165deg, #040812 0%, #0a1424 50%, #050a12 100%)"

  return (
    <section className="relative mx-auto w-full max-w-6xl px-3 py-5 sm:px-6 sm:py-7">
      <RaffleBannerFrame
        bannerBgUrl={raffle.banner_bg_url}
        className="rounded-[1.75rem] border-2 px-3 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-7"
        style={{
          borderColor: CYAN,
          boxShadow: "0 0 48px rgba(0,229,255,0.28), inset 0 0 80px rgba(0,229,255,0.05)",
        }}
        defaultBackground={defaultBackground}
      >
        <FestiveBackdrop />

        <header className="relative z-10 flex flex-col items-center gap-3 text-center lg:flex-row lg:items-start lg:justify-between lg:text-left">
          <img src="/brand/logo-lockup.png" alt="Movil Zone" className="h-10 w-auto sm:h-12" />
          <div className="lg:max-w-md lg:flex-1 lg:px-4">
            <p className="text-[10px] font-bold tracking-[0.18em] text-white/55 uppercase sm:text-xs">
              {raffle.title}
            </p>
            <h2
              className="mt-1 text-2xl font-black tracking-tight sm:text-4xl"
              style={{
                backgroundImage: `linear-gradient(90deg, ${GOLD} 5%, #fff6cc 40%, ${CYAN} 75%, ${GOLD} 100%)`,
                WebkitBackgroundClip: "text",
                color: "transparent",
              }}
            >
              ¡GRAN SORTEO DIGITAL!
            </h2>
            <p className="mt-2 text-sm font-bold text-white sm:text-base">
              ¡LLEVATE INCREÍBLES PREMIOS CON TU NÚMERO!
            </p>
          </div>
          <PriceBadge priceLabel={priceLabel} />
        </header>

        {cards.size > 0 ? (
        <div className={`relative z-10 mt-6 ${podiumGridClass(count)}`}>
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
        ) : null}

        <footer className="relative z-10 mt-8 flex flex-col gap-4 border-t border-white/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-bold text-white sm:text-base">
              {formatRaffleDrawDatePromo(raffle.draw_date)} · Transmisión en vivo por Instagram{" "}
              <span className="text-[#00e5ff]">{instagram}</span> 📽️
            </p>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-white/65 sm:text-sm">
              Elegí tus números online, reservá y pagá por transferencia.
            </p>
          </div>
          <Link
            href="/sorteo"
            className="inline-flex shrink-0 flex-col items-center justify-center rounded-2xl px-6 py-4 text-center font-black text-[#0a0f18] shadow-[0_0_28px_rgba(0,229,255,0.4)] transition hover:scale-[1.02] sm:min-w-[18rem]"
            style={{
              background: `linear-gradient(135deg, ${CYAN} 0%, #8cf7ff 45%, ${GOLD} 100%)`,
            }}
          >
            <span className="text-sm sm:text-base">👉 ENTRAR AL SORTEO · RESERVÁ TU NÚMERO 🎟️</span>
          </Link>
        </footer>
      </RaffleBannerFrame>
    </section>
  )
}

function PriceBadge({ priceLabel }: { priceLabel: string }) {
  return (
    <div
      className="relative flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border-2 text-center sm:h-32 sm:w-32"
      style={{
        borderColor: CYAN,
        background: "radial-gradient(circle at 30% 20%, rgba(0,229,255,0.35), rgba(5,12,22,0.95) 65%)",
        boxShadow: "0 0 24px rgba(0,229,255,0.35)",
      }}
    >
      <p className="px-2 text-[9px] font-bold leading-tight text-[#00e5ff] uppercase">Valor del número</p>
      <p className="mt-1 text-lg font-black text-[#ffd86a] sm:text-xl">{priceLabel}</p>
      <p className="mt-0.5 px-1 text-[9px] font-extrabold leading-tight text-white">
        ¡Números desde {priceLabel}!
      </p>
    </div>
  )
}

function FestiveBackdrop() {
  const tickets = ["00", "07", "23", "41", "88", "99", "15", "62"]
  const pieces = Array.from({ length: 36 }, (_, index) => index)
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {tickets.map((label, index) => (
        <span
          key={`ticket-${label}`}
          className="absolute rounded border border-[#00e5ff]/25 bg-black/50 px-1.5 py-0.5 text-[9px] font-bold text-[#00e5ff]/70 motion-safe:animate-[confetti-fall_8s_linear_infinite]"
          style={{
            left: `${8 + index * 11}%`,
            top: `${(index * 13) % 40}%`,
            animationDelay: `${index * 0.6}s`,
            transform: `rotate(${-12 + index * 7}deg)`,
          }}
        >
          {label}
        </span>
      ))}
      {pieces.map((index) => (
        <span
          key={index}
          className="absolute block rounded-sm opacity-70 motion-safe:animate-[confetti-fall_7s_linear_infinite]"
          style={{
            left: `${(index * 19) % 100}%`,
            top: `${-5 - (index % 6) * 6}%`,
            width: index % 2 === 0 ? 5 : 3,
            height: index % 2 === 0 ? 8 : 5,
            backgroundColor: index % 3 === 0 ? GOLD : index % 3 === 1 ? CYAN : "#fff",
            animationDelay: `${(index % 10) * 0.4}s`,
          }}
        />
      ))}
    </div>
  )
}