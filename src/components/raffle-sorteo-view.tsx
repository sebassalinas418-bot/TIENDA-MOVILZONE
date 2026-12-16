"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { RafflePrizesShowcase } from "@/components/raffles/raffle-prizes-showcase"
import { RaffleWinnersPublicSlot } from "@/components/raffles/raffle-winners-public-slot"
import { prizeDisplayDescription, prizeDisplayTitle } from "@/lib/raffles/prize-display"
import type { Raffle, RaffleTicketPublic } from "@/types/raffle"

type ActiveResponse = {
  ok: boolean
  raffle: Raffle | null
  tickets: RaffleTicketPublic[]
  error?: string
}

type ReserveSuccess = {
  ok: true
  numbers: string[]
  totalAmount: number
  alias_transferencia: string
  whatsappUrl: string
}

type ReserveConflict = {
  ok: false
  error: string
  unavailableNumbers?: string[]
}

const CYAN = "#00e5ff"

function formatDrawDate(iso: string) {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  return `${day}/${month}/${year} ${hours}:${minutes}`
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value)
}

export function RaffleSorteoView() {
  const [raffle, setRaffle] = useState<Raffle | null>(null)
  const [tickets, setTickets] = useState<RaffleTicketPublic[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [buyerName, setBuyerName] = useState("")
  const [buyerPhone, setBuyerPhone] = useState("")
  const [reserveBusy, setReserveBusy] = useState(false)
  const [banner, setBanner] = useState<{ tone: "error" | "warn" | "ok"; text: string } | null>(null)
  const [success, setSuccess] = useState<ReserveSuccess | null>(null)
  const [aliasCopied, setAliasCopied] = useState(false)

  const loadActive = useCallback(async () => {
    setLoadError(null)
    try {
      const response = await fetch("/api/raffles/active", { cache: "no-store" })
      const data = (await response.json()) as ActiveResponse
      if (!response.ok || !data.ok) {
        setLoadError(data.error ?? "No se pudo cargar el sorteo.")
        setRaffle(null)
        setTickets([])
        return
      }
      setRaffle(data.raffle)
      setTickets(data.tickets ?? [])
    } catch {
      setLoadError("Error de red al cargar el sorteo.")
      setRaffle(null)
      setTickets([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadActive()
  }, [loadActive])

  const counts = useMemo(() => {
    let available = 0
    let reserved = 0
    let paid = 0
    for (const ticket of tickets) {
      if (ticket.status === "available") available += 1
      else if (ticket.status === "reserved") reserved += 1
      else if (ticket.status === "paid") paid += 1
    }
    return { available, reserved, paid }
  }, [tickets])

  const selectedList = useMemo(
    () => [...selected].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [selected]
  )

  const totalToPay =
    raffle && selectedList.length > 0 ? selectedList.length * raffle.ticket_price : 0

  function toggleNumber(label: string, status: RaffleTicketPublic["status"]) {
    if (status !== "available" || success) return
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  async function copyAlias(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setAliasCopied(true)
      window.setTimeout(() => setAliasCopied(false), 2000)
    } catch {
      setBanner({ tone: "warn", text: "No pudimos copiar el alias. Copialo manualmente." })
    }
  }

  async function onReserve() {
    if (!raffle || selectedList.length < 1) return
    const name = buyerName.trim()
    const phone = buyerPhone.trim()
    if (!name || !phone) {
      setBanner({ tone: "warn", text: "Completá nombre y WhatsApp / teléfono." })
      return
    }

    setReserveBusy(true)
    setBanner(null)
    try {
      const response = await fetch("/api/raffles/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raffleId: raffle.id,
          numbers: selectedList,
          buyerName: name,
          buyerPhone: phone,
        }),
      })
      const data = (await response.json()) as ReserveSuccess | ReserveConflict

      if (response.status === 409 || !data.ok) {
        const conflict = data as ReserveConflict
        const nums = conflict.unavailableNumbers?.join(", ") ?? ""
        setBanner({
          tone: "warn",
          text: nums
            ? `${conflict.error ?? "Algunos números ya no están disponibles."}: ${nums}`
            : (conflict.error ?? "No se pudo reservar."),
        })
        setSelected(new Set())
        await loadActive()
        return
      }

      const ok = data as ReserveSuccess
      setSuccess(ok)
      setSelected(new Set())
      setBanner({
        tone: "ok",
        text: `Reserva confirmada: ${ok.numbers.join(", ")}.`,
      })
      await loadActive()
    } catch {
      setBanner({ tone: "error", text: "Error de red al reservar." })
    } finally {
      setReserveBusy(false)
    }
  }

  return (
    <article className="min-h-[calc(100vh-8rem)] bg-black text-white">
      <RaffleWinnersPublicSlot hideWhenActiveRaffle className="bg-black" />
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <p
          className="text-xs font-bold tracking-[0.2em] uppercase"
          style={{ color: CYAN }}
        >
          Sorteo digital
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Movil Zone</h1>

        {loading ? (
          <p className="mt-10 text-center text-white/70">Cargando sorteo…</p>
        ) : loadError ? (
          <div className="mt-10 rounded-2xl border border-red-500/40 bg-red-950/40 px-5 py-6 text-center">
            <p className="font-semibold text-red-200">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true)
                void loadActive()
              }}
              className="mt-4 rounded-full px-5 py-2 text-sm font-bold text-black"
              style={{ backgroundColor: CYAN }}
            >
              Reintentar
            </button>
          </div>
        ) : !raffle ? (
          <EmptySorteoState />
        ) : (
          <>
            <header className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,280px)_1fr]">
                <div className="relative aspect-square w-full bg-black lg:aspect-auto lg:min-h-[280px]">
                  {raffle.image_url ? (
                    <Image
                      src={raffle.image_url}
                      alt={raffle.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 1024px) 100vw, 280px"
                      unoptimized={raffle.image_url.startsWith("http")}
                    />
                  ) : (
                    <div className="flex h-full min-h-[200px] items-center justify-center text-white/40">
                      Sin foto del premio
                    </div>
                  )}
                </div>
                <div className="px-5 py-6 sm:px-8 sm:py-8">
                  <h2 className="text-2xl font-black tracking-tight uppercase sm:text-3xl">
                    {prizeDisplayTitle(raffle, 1) || raffle.title}
                  </h2>
                  {prizeDisplayDescription(raffle, 1) ? (
                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#00e5ff]/80">
                      {prizeDisplayDescription(raffle, 1)}
                    </p>
                  ) : null}
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-white/50 uppercase">
                        Fecha del sorteo
                      </p>
                      <p className="mt-1 text-lg font-bold">{formatDrawDate(raffle.draw_date)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-white/50 uppercase">
                        Valor por número
                      </p>
                      <p className="mt-1 text-2xl font-black" style={{ color: CYAN }}>
                        {formatMoney(raffle.ticket_price)}
                      </p>
                    </div>
                  </div>
                  {raffle.winning_number ? (
                    <div
                      className="mt-6 rounded-xl border-2 px-4 py-4 text-center"
                      style={{ borderColor: CYAN, backgroundColor: "rgba(0,229,255,0.08)" }}
                    >
                      <p className="text-xs font-bold tracking-[0.15em] text-white/70 uppercase">
                        Número ganador
                      </p>
                      <p className="mt-2 text-4xl font-black tabular-nums" style={{ color: CYAN }}>
                        {raffle.winning_number}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </header>

            {!raffle.winning_number ? <RafflePrizesShowcase raffle={raffle} /> : null}

            {raffle.winning_number ? (
              <p className="mt-6 text-center text-sm text-white/60">
                Este sorteo ya tiene ganador. Próximamente publicaremos un nuevo sorteo.
              </p>
            ) : (
              <>
                <RaffleCounts counts={counts} />

                <div
                  className="mt-4 grid gap-2 sm:gap-2.5"
                  style={{
                    gridTemplateColumns: "repeat(auto-fill, minmax(3.25rem, 1fr))",
                  }}
                >
                  {tickets.map((ticket) => {
                    const isSelected = selected.has(ticket.number_label)
                    const isAvailable = ticket.status === "available"
                    const base =
                      "flex aspect-square items-center justify-center rounded-lg border text-sm font-bold tabular-nums transition sm:text-base"
                    let className = base
                    let style: CSSProperties = {}
                    if (ticket.status === "reserved") {
                      className += " cursor-not-allowed border-amber-500/60 bg-amber-500/20 text-amber-100"
                    } else if (ticket.status === "paid") {
                      className += " cursor-not-allowed border-emerald-600/70 bg-emerald-900/50 text-emerald-100"
                    } else if (isSelected) {
                      className += " border-transparent text-black shadow-[0_0_16px_rgba(0,229,255,0.55)]"
                      style = { backgroundColor: CYAN, borderColor: CYAN }
                    } else {
                      className +=
                        " cursor-pointer border-[#00e5ff]/50 bg-zinc-900 text-white hover:border-[#00e5ff] hover:bg-zinc-800"
                    }
                    return (
                      <button
                        key={ticket.id}
                        type="button"
                        disabled={!isAvailable || Boolean(success)}
                        onClick={() => toggleNumber(ticket.number_label, ticket.status)}
                        className={className}
                        style={style}
                        aria-pressed={isSelected}
                        aria-label={`Número ${ticket.number_label}, ${ticket.status}`}
                      >
                        {ticket.number_label}
                      </button>
                    )
                  })}
                </div>

                {banner ? (
                  <p
                    role="status"
                    className={`mt-6 rounded-xl px-4 py-3 text-center text-sm font-semibold ${
                      banner.tone === "error"
                        ? "bg-red-950/80 text-red-200"
                        : banner.tone === "warn"
                          ? "bg-amber-950/80 text-amber-100"
                          : "bg-emerald-950/60 text-emerald-100"
                    }`}
                  >
                    {banner.text}
                  </p>
                ) : null}

                {success ? (
                  <section
                    className="mt-8 rounded-2xl border-2 px-5 py-6 sm:px-8"
                    style={{ borderColor: CYAN, backgroundColor: "rgba(0,229,255,0.06)" }}
                  >
                    <h3 className="text-xl font-black">¡Números reservados!</h3>
                    <p className="mt-2 text-white/85">
                      Transferí <strong>{formatMoney(success.totalAmount)}</strong> al alias{" "}
                      <strong className="text-white">{success.alias_transferencia}</strong> y enviá el
                      comprobante por WhatsApp.
                    </p>
                    <p className="mt-2 text-sm text-white/70">Números: {success.numbers.join(", ")}</p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <a
                        href={success.whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-black text-black"
                        style={{ backgroundColor: "#25D366" }}
                      >
                        Enviar comprobante por WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSuccess(null)
                          setBanner(null)
                        }}
                        className="inline-flex h-12 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10"
                      >
                        Elegir otros números
                      </button>
                    </div>
                  </section>
                ) : null}

                {selectedList.length > 0 && !success ? (
                  <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 pb-[env(safe-area-inset-bottom)]">
                    <div className="pointer-events-auto mx-auto max-w-6xl border-t border-white/10 bg-zinc-950/95 px-4 py-4 shadow-[0_-8px_32px_rgba(0,0,0,0.6)] backdrop-blur-md sm:px-6">
                      <p className="text-xs font-bold tracking-wide text-white/50 uppercase">
                        Tu selección ({selectedList.length})
                      </p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {selectedList.join(" · ")}
                      </p>
                      <p className="mt-2 text-lg font-black" style={{ color: CYAN }}>
                        Total a pagar: {formatMoney(totalToPay)}
                      </p>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="text-xs font-semibold text-white/70">Nombre y apellido</span>
                          <input
                            value={buyerName}
                            onChange={(event) => setBuyerName(event.target.value)}
                            className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-black px-3 text-sm text-white outline-none focus:border-[#00e5ff]"
                            autoComplete="name"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-white/70">WhatsApp / teléfono</span>
                          <input
                            value={buyerPhone}
                            onChange={(event) => setBuyerPhone(event.target.value)}
                            className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-black px-3 text-sm text-white outline-none focus:border-[#00e5ff]"
                            autoComplete="tel"
                            inputMode="tel"
                          />
                        </label>
                      </div>

                      {raffle.alias_transferencia ? (
                        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-3 py-3">
                          <span className="text-sm text-white/70">Alias:</span>
                          <span className="font-bold text-white">{raffle.alias_transferencia}</span>
                          <button
                            type="button"
                            onClick={() => void copyAlias(raffle.alias_transferencia)}
                            className="ml-auto rounded-full border border-[#00e5ff]/50 px-3 py-1.5 text-xs font-bold text-[#00e5ff] hover:bg-[#00e5ff]/10"
                          >
                            {aliasCopied ? "Copiado" : "Copiar"}
                          </button>
                        </div>
                      ) : null}

                      <button
                        type="button"
                        disabled={reserveBusy}
                        onClick={() => void onReserve()}
                        className="mt-4 flex h-12 w-full items-center justify-center rounded-full text-sm font-black text-black disabled:opacity-60"
                        style={{ backgroundColor: CYAN }}
                      >
                        {reserveBusy ? "Reservando…" : "Reservar números"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {selectedList.length > 0 && !success ? (
                  <div className="h-48 sm:h-56" aria-hidden />
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function EmptySorteoState() {
  return (
    <div className="mt-12 rounded-2xl border border-white/10 bg-zinc-950 px-6 py-14 text-center">
      <p className="text-lg font-bold text-white">No hay sorteo activo en este momento</p>
      <p className="mt-3 text-sm text-white/60">
        Volvé pronto o seguinos en redes para el próximo sorteo.
      </p>
      <LinkTienda />
    </div>
  )
}

function RaffleCounts({ counts }: { counts: { available: number; reserved: number; paid: number } }) {
  return (
    <div className="mt-8 flex flex-wrap gap-3 text-sm font-semibold">
      <span className="rounded-full border border-[#00e5ff]/40 bg-zinc-900 px-4 py-2">
        Disponibles: <span style={{ color: CYAN }}>{counts.available}</span>
      </span>
      <span className="rounded-full border border-amber-500/40 bg-amber-950/30 px-4 py-2 text-amber-100">
        Reservados: {counts.reserved}
      </span>
      <span className="rounded-full border border-emerald-600/40 bg-emerald-950/30 px-4 py-2 text-emerald-100">
        Vendidos: {counts.paid}
      </span>
    </div>
  )
}

function LinkTienda() {
  return (
    <Link
      href="/tienda"
      className="mt-8 inline-flex rounded-full px-6 py-3 text-sm font-black text-black"
      style={{ backgroundColor: CYAN }}
    >
      Ir a la tienda
    </Link>
  )
}