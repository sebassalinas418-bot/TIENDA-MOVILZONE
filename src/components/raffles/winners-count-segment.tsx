"use client"

import type { RaffleWinnersCount } from "@/lib/raffles/winners"

const OPTIONS: { count: RaffleWinnersCount; label: string }[] = [
  { count: 1, label: "1 Ganador / Premio" },
  { count: 2, label: "2 Ganadores / Premios" },
  { count: 3, label: "3 Ganadores / Premios" },
]

export function WinnersCountSegment({
  value,
  onChange,
  disabled = false,
}: {
  value: RaffleWinnersCount
  onChange: (count: RaffleWinnersCount) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-gray-600">Cantidad de premios / ganadores</span>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map((option) => {
          const active = value === option.count
          return (
            <button
              key={option.count}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option.count)}
              className={`rounded-full px-3 py-2 text-xs font-bold sm:text-sm ${
                active ? "bg-sky-500 text-white" : "bg-gray-100 text-gray-800 hover:bg-gray-200"
              } disabled:opacity-50`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}