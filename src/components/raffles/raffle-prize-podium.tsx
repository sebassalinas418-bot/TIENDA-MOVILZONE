"use client"

import Image from "next/image"
import type { RafflePrizeCard } from "@/lib/raffles/prize-display"

const GOLD = "#f5c542"

export function RafflePrizePodiumCard({
  card,
  variant,
  featured = false,
  size = "default",
}: {
  card: RafflePrizeCard
  variant: "gold" | "silver" | "bronze"
  featured?: boolean
  size?: "default" | "compact"
}) {
  const compact = size === "compact"
  const border =
    variant === "gold"
      ? "border-amber-400/90"
      : variant === "silver"
        ? "border-slate-300/50"
        : "border-amber-700/60"

  const trophy = variant === "gold" ? "🥇" : variant === "silver" ? "🥈" : "🥉"

  const podiumBg =
    variant === "gold"
      ? "from-amber-600/40 to-amber-900/20"
      : variant === "silver"
        ? "from-slate-400/25 to-slate-700/15"
        : "from-amber-800/35 to-amber-950/20"

  const featuredMotion = compact
    ? featured
      ? "order-first lg:order-none lg:-mt-3 lg:scale-[1.04]"
      : ""
    : featured
      ? "order-first lg:order-none lg:-mt-4 lg:scale-[1.05]"
      : ""

  return (
    <article className={`relative flex flex-col items-center ${featuredMotion}`}>
      {featured ? (
        <div
          className={`mb-1 rounded-full font-black tracking-wide text-[#1a1200] uppercase ${
            compact ? "px-2.5 py-0.5 text-[8px] sm:text-[9px]" : "mb-2 px-4 py-1 text-[10px]"
          }`}
          style={{ background: `linear-gradient(90deg, ${GOLD}, #fff0a8, ${GOLD})` }}
        >
          {card.podiumLabel}
        </div>
      ) : (
        <p
          className={`font-black tracking-wide text-white/70 uppercase ${
            compact ? "text-[9px] sm:text-[10px]" : "text-xs"
          }`}
        >
          {card.podiumLabel}
        </p>
      )}
      <p
        className={compact ? "mt-0.5 text-xl sm:text-2xl" : "mt-1 text-3xl sm:text-4xl"}
        aria-hidden
      >
        {trophy}
      </p>
      {card.imageUrl ? (
        <div
          className={`relative mt-1.5 overflow-hidden rounded-lg border border-white/15 bg-[#0a1020]/80 sm:mt-2 sm:rounded-xl ${
            compact
              ? featured
                ? "h-24 w-24 sm:h-28 sm:w-28"
                : "h-[5.25rem] w-[5.25rem] sm:h-24 sm:w-24"
              : featured
                ? "h-32 w-32 sm:h-40 sm:w-40"
                : "h-24 w-24 sm:h-28 sm:w-28"
          }`}
        >
          <Image
            src={card.imageUrl}
            alt={card.title}
            fill
            className="object-contain p-2"
            sizes="160px"
            unoptimized={card.imageUrl.startsWith("http")}
          />
        </div>
      ) : null}
      <div
        className={`w-[85%] rounded-t-lg border-t-2 bg-gradient-to-b ${podiumBg} ${border} ${
          compact ? "mt-2 h-2 max-w-[7.5rem]" : "mt-3 h-3 max-w-[12rem]"
        }`}
      />
      <div
        className={`rounded-b-md bg-gradient-to-b ${podiumBg} opacity-80 ${
          compact ? "h-3 w-[70%] max-w-[6rem]" : "h-5 w-[70%] max-w-[10rem]"
        }`}
      />

      {card.title ? (
        <p
          className={`max-w-[16rem] text-center font-black uppercase leading-snug text-white ${
            compact ? "mt-2 text-xs sm:text-sm" : "mt-4 text-sm sm:text-base"
          }`}
        >
          {card.title}
        </p>
      ) : null}
      {card.place === 1 && card.description ? (
        <p className="mt-2 max-w-[18rem] line-clamp-2 text-center text-xs leading-relaxed text-[#00e5ff]/75 sm:text-sm">
          {card.description}
        </p>
      ) : null}
    </article>
  )
}