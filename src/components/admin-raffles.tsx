"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  StoreProductImageField,
  type StoreProductImageFieldHandle,
} from "@/components/store-product-image-field"
import { isPersistableProductImage } from "@/lib/store-product-images/public-url"
import {
  datetimeLocalToIso,
  fetchRaffleAdmin,
  formatRaffleWhen,
  postRaffleAdmin,
  toDatetimeLocalValue,
  whatsAppChatHref,
} from "@/lib/raffles/admin-client"
import { WinnersCountSegment } from "@/components/raffles/winners-count-segment"
import {
  clampWinnersCount,
  emptyWinnersPodium,
  placesForCount,
  trimWinnersForSave,
  type RaffleWinnersCount,
} from "@/lib/raffles/winners"
import {
  formatRaffleNumberLabel,
  RAFFLE_STATUSES,
  type Raffle,
  type RaffleTicket,
  type RaffleWinnerEntry,
  type RaffleWinnerPlace,
} from "@/types/raffle"

type TicketFilter = "all" | "available" | "reserved" | "paid"

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

function emptyForm() {
  return {
    title: "",
    description: "",
    image_url: "",
    banner_bg_url: "",
    ticket_price: 1000,
    total_numbers: 100,
    draw_date_local: "",
    alias_transferencia: "",
    whatsapp_number: "",
    status: "active" as Raffle["status"],
    winning_number: "",
    show_winners_banner: true,
    winners_count: 1 as RaffleWinnersCount,
    winners: trimWinnersForSave(emptyWinnersPodium(), 1),
  }
}

export function AdminRaffles({
  createNewSignal = 0,
  refreshSignal = 0,
}: {
  createNewSignal?: number
  refreshSignal?: number
}) {
  const [raffles, setRaffles] = useState<Raffle[]>([])
  const [tickets, setTickets] = useState<RaffleTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedRaffleId, setSelectedRaffleId] = useState<string | "new">("new")
  const [form, setForm] = useState(emptyForm())
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState("")
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all")
  const [selectedTicketIds, setSelectedTicketIds] = useState<Set<string>>(new Set())
  const [imageError, setImageError] = useState("")
  const [bannerBgError, setBannerBgError] = useState("")
  const imageRef = useRef<StoreProductImageFieldHandle>(null)
  const bannerBgRef = useRef<StoreProductImageFieldHandle>(null)

  const selectedRaffle = useMemo(
    () => (selectedRaffleId === "new" ? null : raffles.find((item) => item.id === selectedRaffleId) ?? null),
    [raffles, selectedRaffleId]
  )

  const raffleTickets = useMemo(() => {
    if (selectedRaffleId === "new") return []
    return tickets.filter((ticket) => ticket.raffle_id === selectedRaffleId)
  }, [tickets, selectedRaffleId])

  const stats = useMemo(() => {
    const price = selectedRaffle?.ticket_price ?? form.ticket_price
    let available = 0
    let reserved = 0
    let paid = 0
    for (const ticket of raffleTickets) {
      if (ticket.status === "available") available += 1
      else if (ticket.status === "reserved") reserved += 1
      else paid += 1
    }
    return {
      available,
      reserved,
      paid,
      pendingAmount: reserved * price,
      collectedAmount: paid * price,
    }
  }, [raffleTickets, selectedRaffle, form.ticket_price])

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase()
    return raffleTickets.filter((ticket) => {
      if (ticketFilter === "available" && ticket.status !== "available") return false
      if (ticketFilter === "reserved" && ticket.status !== "reserved") return false
      if (ticketFilter === "paid" && ticket.status !== "paid") return false
      if (!query) return true
      const haystack = [
        ticket.number_label,
        ticket.buyer_name ?? "",
        ticket.buyer_phone ?? "",
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [raffleTickets, search, ticketFilter])

  const winnerTicket = useMemo(() => {
    const raw = form.winning_number.trim() || selectedRaffle?.winning_number?.trim() || ""
    if (!raw || !selectedRaffle) return null
    const label = formatRaffleNumberLabel(Number(raw), selectedRaffle.total_numbers)
    return raffleTickets.find((ticket) => ticket.number_label === label || ticket.number_label === raw) ?? null
  }, [form.winning_number, selectedRaffle, raffleTickets])

  const load = useCallback(async () => {
    setError(null)
    try {
      const data = await fetchRaffleAdmin()
      if (!data.ok) {
        setError(
          data.error === "No autorizado."
            ? "No autorizado en el servidor. Recargá la página; si sigue, cerrá sesión y volvé a entrar con tu cuenta admin (o activá de nuevo el acceso desde Mi cuenta)."
            : (data.error ?? "No autorizado o error al cargar.")
        )
        return
      }
      setRaffles(data.raffles ?? [])
      setTickets(data.tickets ?? [])
    } catch {
      setError("Error de red al cargar sorteos.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (createNewSignal < 1) return
    setSelectedRaffleId("new")
    setSelectedTicketIds(new Set())
    setForm(emptyForm())
  }, [createNewSignal])

  useEffect(() => {
    if (refreshSignal < 1) return
    void load()
  }, [refreshSignal, load])

  useEffect(() => {
    if (selectedRaffleId === "new") {
      setForm(emptyForm())
      return
    }
    const raffle = raffles.find((item) => item.id === selectedRaffleId)
    if (!raffle) return
    setForm({
      title: raffle.title,
      description: raffle.description,
      image_url: raffle.image_url,
      banner_bg_url: raffle.banner_bg_url ?? "",
      ticket_price: raffle.ticket_price,
      total_numbers: raffle.total_numbers,
      draw_date_local: toDatetimeLocalValue(raffle.draw_date),
      alias_transferencia: raffle.alias_transferencia,
      whatsapp_number: raffle.whatsapp_number,
      status: raffle.status,
      winning_number: raffle.winning_number ?? "",
      show_winners_banner: raffle.show_winners_banner,
      winners_count: clampWinnersCount(raffle.winners_count),
      winners: trimWinnersForSave(raffle.winners, clampWinnersCount(raffle.winners_count)),
    })
  }, [selectedRaffleId, raffles])

  const didAutoSelect = useRef(false)
  useEffect(() => {
    if (loading || didAutoSelect.current || raffles.length === 0) return
    didAutoSelect.current = true
    const active = raffles.find((item) => item.status === "active") ?? raffles[0]
    setSelectedRaffleId(active.id)
  }, [loading, raffles])

  async function persistImageUrl(): Promise<string> {
    const uploaded = await imageRef.current?.persistPending()
    const next = (uploaded || form.image_url).trim()
    if (next && !isPersistableProductImage(next) && !next.startsWith("http")) {
      throw new Error("La imagen debe ser una URL http(s) válida o subila con el uploader.")
    }
    return next
  }

  async function persistBannerBgUrl(): Promise<string> {
    const uploaded = await bannerBgRef.current?.persistPending()
    const next = (uploaded ?? form.banner_bg_url).trim()
    if (next && !isPersistableProductImage(next) && !next.startsWith("http")) {
      throw new Error("La imagen de fondo debe ser una URL http(s) válida o subila con el uploader.")
    }
    return next
  }

  async function onCreate() {
    setSaving(true)
    setError(null)
    try {
      const image_url = await persistImageUrl()
      const banner_bg_url = await persistBannerBgUrl()
      const draw_date = datetimeLocalToIso(form.draw_date_local)
      if (!form.title.trim() || !draw_date) {
        throw new Error("Completá título y fecha del sorteo.")
      }
      await postRaffleAdmin({
        action: "create",
        title: form.title.trim(),
        description: form.description.trim(),
        image_url,
        banner_bg_url,
        ticket_price: Number(form.ticket_price),
        total_numbers: Number(form.total_numbers),
        alias_transferencia: form.alias_transferencia.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        draw_date,
        status: form.status,
        winners_count: form.winners_count,
        winners: form.winners,
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al crear.")
    } finally {
      setSaving(false)
    }
  }

  async function onUpdate() {
    if (!selectedRaffle) return
    setSaving(true)
    setError(null)
    try {
      const image_url = await persistImageUrl()
      const banner_bg_url = await persistBannerBgUrl()
      const draw_date = datetimeLocalToIso(form.draw_date_local)
      if (!draw_date) throw new Error("Falta la fecha del sorteo.")
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: selectedRaffle.id,
        title: form.title.trim(),
        description: form.description.trim(),
        image_url,
        banner_bg_url,
        ticket_price: Number(form.ticket_price),
        alias_transferencia: form.alias_transferencia.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        draw_date,
        status: form.status,
        winning_number: form.winning_number.trim() || null,
        show_winners_banner: form.show_winners_banner,
        winners_count: form.winners_count,
        winners: form.winners,
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.")
    } finally {
      setSaving(false)
    }
  }

  async function onSaveWinnersPodium() {
    if (!selectedRaffle) return
    setSaving(true)
    setError(null)
    try {
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: selectedRaffle.id,
        show_winners_banner: form.show_winners_banner,
        winners_count: form.winners_count,
        winners: form.winners,
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar podio.")
    } finally {
      setSaving(false)
    }
  }

  function setWinnersCount(count: RaffleWinnersCount) {
    setForm((prev) => ({
      ...prev,
      winners_count: count,
      winners: trimWinnersForSave(prev.winners, count),
    }))
  }

  function updateWinnerPlace(place: RaffleWinnerPlace, patch: Partial<RaffleWinnerEntry>) {
    setForm((prev) => ({
      ...prev,
      winners: prev.winners.map((entry) => (entry.place === place ? { ...entry, ...patch } : entry)),
    }))
  }

  function autofillWinnerName(place: RaffleWinnerPlace, numberRaw: string) {
    if (!selectedRaffle) return
    const normalized = /^\d+$/.test(numberRaw.trim())
      ? formatRaffleNumberLabel(Number(numberRaw.trim()), selectedRaffle.total_numbers)
      : numberRaw.trim()
    const ticket = raffleTickets.find((item) => item.number_label === normalized)
    updateWinnerPlace(place, {
      number_label: normalized,
      winner_name: ticket?.buyer_name?.trim() || "",
    })
  }

  async function onFinishWithWinner() {
    if (!selectedRaffle) return
    const winning = form.winning_number.trim()
    if (!winning) {
      setError("Ingresá el número ganador.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const label = formatRaffleNumberLabel(Number(winning), selectedRaffle.total_numbers)
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: selectedRaffle.id,
        winning_number: label,
        status: "finished",
      })
      setForm((prev) => ({ ...prev, winning_number: label, status: "finished" }))
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cerrar sorteo.")
    } finally {
      setSaving(false)
    }
  }

  async function confirmPayments(ids: string[]) {
    if (ids.length < 1) return
    setSaving(true)
    setError(null)
    try {
      await postRaffleAdmin({ action: "confirm_payment", ticketIds: ids })
      setSelectedTicketIds(new Set())
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al confirmar pagos.")
    } finally {
      setSaving(false)
    }
  }

  async function releaseTickets(ids: string[]) {
    if (ids.length < 1) return
    setSaving(true)
    setError(null)
    try {
      await postRaffleAdmin({ action: "release_tickets", ticketIds: ids })
      setSelectedTicketIds(new Set())
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al liberar.")
    } finally {
      setSaving(false)
    }
  }

  function toggleTicket(id: string) {
    setSelectedTicketIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const bulkReserved = [...selectedTicketIds].filter((id) => {
    const ticket = raffleTickets.find((item) => item.id === id)
    return ticket?.status === "reserved"
  })

  const bulkReleasable = [...selectedTicketIds].filter((id) => {
    const ticket = raffleTickets.find((item) => item.id === id)
    return ticket && ticket.status !== "available"
  })

  const isFinished = selectedRaffle?.status === "finished"

  const raffleSummary = useMemo(() => {
    if (!selectedRaffle) return null
    const total = selectedRaffle.total_numbers
    const price = selectedRaffle.ticket_price
    const sold = stats.paid + stats.reserved
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
    const buyers = new Set<string>()
    for (const ticket of raffleTickets) {
      if (ticket.status === "available") continue
      const key = (ticket.buyer_phone || ticket.buyer_name || ticket.id).trim()
      if (key) buyers.add(key)
    }
    const deliveredCount = form.winners.filter((entry) => entry.delivered).length
    return {
      total,
      price,
      sold,
      pctPaid: pct(stats.paid),
      pctSold: pct(sold),
      pctAvailable: pct(stats.available),
      maxRevenue: total * price,
      uniqueBuyers: buyers.size,
      deliveredCount,
      drawLabel: formatRaffleWhen(selectedRaffle.draw_date),
    }
  }, [selectedRaffle, stats, raffleTickets, form.winners])

  if (loading) {
    return <p className="text-sm text-gray-500">Cargando sorteos…</p>
  }

  return (
    <div className="space-y-8 pb-16">
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm font-semibold text-gray-700">Sorteo</label>
        <select
          value={selectedRaffleId}
          onChange={(event) => {
            setSelectedRaffleId(event.target.value as string | "new")
            setSelectedTicketIds(new Set())
          }}
          className="h-10 min-w-[12rem] rounded-xl border border-gray-200 bg-white px-3 text-sm"
        >
          <option value="new">+ Nuevo sorteo</option>
          {raffles.map((raffle) => (
            <option key={raffle.id} value={raffle.id}>
              {raffle.title} ({raffle.status})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          Actualizar
        </button>
      </div>

      {selectedRaffleId !== "new" && isFinished && selectedRaffle && raffleSummary ? (
        <FinishedRaffleSummary
          raffle={selectedRaffle}
          summary={raffleSummary}
          stats={stats}
          money={money}
          winningNumber={form.winning_number || selectedRaffle.winning_number || ""}
          winnerTicket={winnerTicket}
          winners={form.winners}
          winnersCount={form.winners_count}
          showBanner={form.show_winners_banner}
          raffleTickets={raffleTickets}
          saving={saving}
          onShowBanner={(show_winners_banner) => setForm((prev) => ({ ...prev, show_winners_banner }))}
          onWinnerNumberBlur={(place, value) => autofillWinnerName(place, value)}
          onUpdateWinner={updateWinnerPlace}
          onSave={() => void onSaveWinnersPodium()}
        />
      ) : null}

      {selectedRaffleId !== "new" && !isFinished ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard
            title="Total recaudado (pagados)"
            primary={`${stats.paid} números`}
            secondary={money.format(stats.collectedAmount)}
            tone="emerald"
          />
          <StatCard
            title="Pendiente de cobro (reservados)"
            primary={`${stats.reserved} números`}
            secondary={money.format(stats.pendingAmount)}
            tone="amber"
          />
          <StatCard
            title="Disponibles"
            primary={`${stats.available} números`}
            secondary="Sin reserva"
            tone="sky"
          />
        </div>
      ) : null}

      {selectedRaffleId === "new" || !isFinished ? (
      <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-gray-900">
          {selectedRaffleId === "new" ? "Crear sorteo" : "Configurar sorteo"}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-gray-600">Título</span>
            <input
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
              placeholder="Gran Sorteo Movil Zone"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-gray-600">Descripción del premio</span>
            <textarea
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              rows={3}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
            />
          </label>
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold text-gray-600">Foto del premio</p>
            <div className="mt-2">
              <StoreProductImageField
                ref={imageRef}
                value={form.image_url}
                onChange={(url) => setForm((prev) => ({ ...prev, image_url: url }))}
                onError={setImageError}
                productId={selectedRaffle?.id ?? "raffle-draft"}
                productName={form.title || "Sorteo"}
              />
            </div>
            <label className="mt-3 block">
              <span className="text-xs font-semibold text-gray-500">O pegá URL directa</span>
              <input
                value={form.image_url}
                onChange={(event) => setForm((prev) => ({ ...prev, image_url: event.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
                placeholder="https://..."
              />
            </label>
            {imageError ? <p className="mt-1 text-xs text-rose-600">{imageError}</p> : null}
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold text-gray-600">Imagen de fondo del banner (opcional)</p>
            <p className="mt-0.5 text-[11px] text-gray-500">
              Se usa en el banner del sorteo activo y en el de ganadores. Dejala vacía para el fondo oscuro por defecto.
            </p>
            <div className="mt-2">
              <StoreProductImageField
                ref={bannerBgRef}
                value={form.banner_bg_url}
                onChange={(url) => setForm((prev) => ({ ...prev, banner_bg_url: url }))}
                onError={setBannerBgError}
                productId={selectedRaffle ? `${selectedRaffle.id}-banner-bg` : "raffle-banner-bg-draft"}
                productName={`${form.title || "Sorteo"} banner`}
              />
            </div>
            <label className="mt-3 block">
              <span className="text-xs font-semibold text-gray-500">O pegá URL directa</span>
              <input
                value={form.banner_bg_url}
                onChange={(event) => setForm((prev) => ({ ...prev, banner_bg_url: event.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm"
                placeholder="https://..."
              />
            </label>
            {form.banner_bg_url.trim() ? (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, banner_bg_url: "" }))}
                className="mt-2 text-xs font-semibold text-rose-600 hover:underline"
              >
                Quitar imagen de fondo
              </button>
            ) : null}
            {bannerBgError ? <p className="mt-1 text-xs text-rose-600">{bannerBgError}</p> : null}
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Precio por número ($)</span>
            <input
              type="number"
              min={0}
              value={form.ticket_price}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, ticket_price: Number(event.target.value) }))
              }
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Cantidad de números</span>
            <div className="mt-1 flex gap-2">
              {[100, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={selectedRaffleId !== "new"}
                  onClick={() => setForm((prev) => ({ ...prev, total_numbers: preset }))}
                  className={`rounded-full px-3 py-2 text-xs font-bold ${
                    form.total_numbers === preset ? "bg-sky-500 text-white" : "bg-gray-100 text-gray-800"
                  } disabled:opacity-50`}
                >
                  {preset}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={10000}
                disabled={selectedRaffleId !== "new"}
                value={form.total_numbers}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, total_numbers: Number(event.target.value) }))
                }
                className="h-10 w-24 rounded-xl border border-gray-200 px-2 text-sm disabled:bg-gray-50"
              />
            </div>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Fecha y hora del sorteo</span>
            <input
              type="datetime-local"
              value={form.draw_date_local}
              onChange={(event) => setForm((prev) => ({ ...prev, draw_date_local: event.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Estado</span>
            <select
              value={form.status}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, status: event.target.value as Raffle["status"] }))
              }
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
            >
              {RAFFLE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-gray-600">Alias / CBU transferencia</span>
            <input
              value={form.alias_transferencia}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, alias_transferencia: event.target.value }))
              }
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-gray-600">WhatsApp comprobantes</span>
            <input
              value={form.whatsapp_number}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, whatsapp_number: event.target.value }))
              }
              className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3 text-sm"
              placeholder="5492302..."
            />
          </label>

          <div className="sm:col-span-2">
            <WinnersCountSegment value={form.winners_count} onChange={setWinnersCount} />
          </div>

          {placesForCount(form.winners_count).map((place) => {
            const entry = form.winners.find((item) => item.place === place)!
            const placeLabel =
              place === 1 ? "1° Premio" : place === 2 ? "2° Premio" : "3° Premio"
            return (
              <div key={place} className="rounded-xl border border-gray-100 bg-gray-50 p-4 sm:col-span-2 lg:col-span-1">
                <p className="text-sm font-bold text-gray-900">{placeLabel}</p>
                <label className="mt-3 block">
                  <span className="text-xs font-semibold text-gray-600">Nombre del premio</span>
                  <input
                    value={entry.prize_title}
                    onChange={(event) =>
                      updateWinnerPlace(place, { prize_title: event.target.value })
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                    placeholder="Ej: el producto que sorteás"
                  />
                </label>
                <label className="mt-2 block">
                  <span className="text-xs font-semibold text-gray-600">Foto del premio (URL)</span>
                  <input
                    value={entry.prize_image_url}
                    onChange={(event) =>
                      updateWinnerPlace(place, { prize_image_url: event.target.value })
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
                    placeholder="https://..."
                  />
                </label>
              </div>
            )
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {selectedRaffleId === "new" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void onCreate()}
              className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-400 disabled:opacity-60"
            >
              Crear sorteo
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void onUpdate()}
              className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-400 disabled:opacity-60"
            >
              Guardar cambios
            </button>
          )}
        </div>
      </section>
      ) : null}

      {selectedRaffle && !isFinished ? (
        <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-bold text-gray-900">Cierre y número ganador</h2>
          <p className="mt-1 text-sm text-gray-600">
            Al cerrar, el sorteo pasa a <strong>finished</strong> y queda registrado el ganador.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-gray-600">Número ganador</span>
              <input
                value={form.winning_number}
                onChange={(event) => setForm((prev) => ({ ...prev, winning_number: event.target.value }))}
                className="mt-1 h-11 w-40 rounded-xl border border-gray-200 px-3 text-sm font-bold tabular-nums"
                placeholder="00"
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onFinishWithWinner()}
              className="rounded-full bg-neutral-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              Cerrar sorteo con ganador
            </button>
          </div>
          {winnerTicket ? (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <p className="font-bold">
                Ganador del número {winnerTicket.number_label}:{" "}
                {winnerTicket.buyer_name ?? "Sin nombre"} — {winnerTicket.buyer_phone ?? "Sin teléfono"}
              </p>
              <p className="mt-1 text-emerald-800">
                Estado del ticket: {winnerTicket.status} · Reserva: {formatRaffleWhen(winnerTicket.reserved_at)} ·
                Pago: {formatRaffleWhen(winnerTicket.paid_at)}
              </p>
            </div>
          ) : form.winning_number.trim() || selectedRaffle.winning_number ? (
            <p className="mt-3 text-sm text-amber-800">
              Ese número no tiene comprador asignado o aún está disponible.
            </p>
          ) : null}
        </section>
      ) : null}

      {selectedRaffle && !isFinished ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-bold text-gray-900">Números</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar número, nombre o teléfono"
                className="h-10 min-w-[14rem] flex-1 rounded-xl border border-gray-200 px-3 text-sm sm:flex-none"
              />
              <select
                value={ticketFilter}
                onChange={(event) => setTicketFilter(event.target.value as TicketFilter)}
                className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm"
              >
                <option value="all">Todos</option>
                <option value="reserved">Reservados pendientes</option>
                <option value="paid">Pagados</option>
                <option value="available">Disponibles</option>
              </select>
            </div>
          </div>

          {selectedTicketIds.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2">
              <span className="text-sm font-semibold text-sky-900">{selectedTicketIds.size} seleccionados</span>
              <button
                type="button"
                disabled={saving || bulkReserved.length === 0}
                onClick={() => void confirmPayments(bulkReserved)}
                className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
              >
                Confirmar pago (reservados)
              </button>
              <button
                type="button"
                disabled={saving || bulkReleasable.length === 0}
                onClick={() => void releaseTickets(bulkReleasable)}
                className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-800 disabled:opacity-50"
              >
                Liberar
              </button>
              <button
                type="button"
                onClick={() => setSelectedTicketIds(new Set())}
                className="text-xs font-semibold text-sky-800 underline"
              >
                Limpiar
              </button>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                <tr>
                  <th className="px-3 py-3">
                    <span className="sr-only">Seleccionar</span>
                  </th>
                  <th className="px-3 py-3">Número</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Comprador</th>
                  <th className="px-3 py-3">Teléfono</th>
                  <th className="px-3 py-3">Fechas</th>
                  <th className="px-3 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                      Sin resultados para este filtro.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((ticket) => {
                    const wa = whatsAppChatHref(ticket.buyer_phone)
                    return (
                      <tr key={ticket.id} className="align-top">
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={selectedTicketIds.has(ticket.id)}
                            onChange={() => toggleTicket(ticket.id)}
                            aria-label={`Seleccionar ${ticket.number_label}`}
                          />
                        </td>
                        <td className="px-3 py-3 font-bold tabular-nums text-gray-900">{ticket.number_label}</td>
                        <td className="px-3 py-3">
                          <StatusBadge status={ticket.status} />
                        </td>
                        <td className="px-3 py-3 text-gray-800">{ticket.buyer_name ?? "—"}</td>
                        <td className="px-3 py-3">
                          {ticket.buyer_phone ? (
                            wa ? (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-[#25D366] hover:underline"
                              >
                                {ticket.buyer_phone}
                              </a>
                            ) : (
                              ticket.buyer_phone
                            )
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs text-gray-600">
                          <div>Reserva: {formatRaffleWhen(ticket.reserved_at)}</div>
                          <div>Pago: {formatRaffleWhen(ticket.paid_at)}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-1">
                            {ticket.status === "reserved" ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void confirmPayments([ticket.id])}
                                className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                              >
                                Confirmar pago
                              </button>
                            ) : null}
                            {ticket.status !== "available" ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void releaseTickets([ticket.id])}
                                className="rounded-full border border-gray-200 px-3 py-1 text-xs font-bold text-gray-700"
                              >
                                Liberar
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}

function FinishedRaffleSummary({
  raffle,
  summary,
  stats,
  money,
  winningNumber,
  winnerTicket,
  winners,
  winnersCount,
  showBanner,
  raffleTickets,
  saving,
  onShowBanner,
  onWinnerNumberBlur,
  onUpdateWinner,
  onSave,
}: {
  raffle: Raffle
  summary: {
    total: number
    price: number
    sold: number
    pctPaid: number
    pctSold: number
    pctAvailable: number
    maxRevenue: number
    uniqueBuyers: number
    deliveredCount: number
    drawLabel: string
  }
  stats: { paid: number; reserved: number; available: number; collectedAmount: number; pendingAmount: number }
  money: Intl.NumberFormat
  winningNumber: string
  winnerTicket: RaffleTicket | null
  winners: RaffleWinnerEntry[]
  winnersCount: RaffleWinnersCount
  showBanner: boolean
  raffleTickets: RaffleTicket[]
  saving: boolean
  onShowBanner: (value: boolean) => void
  onWinnerNumberBlur: (place: RaffleWinnerPlace, value: string) => void
  onUpdateWinner: (place: RaffleWinnerPlace, patch: Partial<RaffleWinnerEntry>) => void
  onSave: () => void
}) {
  function ticketForEntry(entry: RaffleWinnerEntry) {
    if (!entry.number_label.trim()) return null
    return (
      raffleTickets.find((ticket) => ticket.number_label === entry.number_label.trim()) ?? null
    )
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950 p-5 text-white shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-emerald-400 uppercase">Sorteo finalizado</p>
          <h2 className="mt-1 text-2xl font-black sm:text-3xl">{raffle.title}</h2>
          <p className="mt-1 text-sm text-white/70">Sorteado: {summary.drawLabel}</p>
        </div>
        <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold">
          {summary.total} números · {money.format(summary.price)} c/u
        </span>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryMetric label="Recaudado (pagados)" value={money.format(stats.collectedAmount)} hint={`${stats.paid} números · ${summary.pctPaid}% del total`} />
        <SummaryMetric label="Pendiente (reservados)" value={money.format(stats.pendingAmount)} hint={`${stats.reserved} números`} />
        <SummaryMetric label="Vendidos / asignados" value={`${summary.sold} / ${summary.total}`} hint={`${summary.pctSold}% del total`} />
        <SummaryMetric label="Compradores únicos" value={String(summary.uniqueBuyers)} hint={`${stats.available} disponibles (${summary.pctAvailable}%)`} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <SummaryMetric
          label="Techo si se vendiera todo"
          value={money.format(summary.maxRevenue)}
          hint="Referencia"
          dim
        />
        <SummaryMetric
          label="N° ganador del sorteo"
          value={winningNumber || "—"}
          hint={
            winnerTicket
              ? `${winnerTicket.buyer_name ?? "Sin nombre"} · ${winnerTicket.buyer_phone ?? "Sin tel."}`
              : "Sin ticket asociado"
          }
        />
        <SummaryMetric
          label="Premios entregados"
          value={`${summary.deliveredCount} / ${winnersCount}`}
          hint={showBanner ? "Banner visible en la tienda" : "Banner oculto en la tienda"}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={showBanner}
            onChange={(event) => onShowBanner(event.target.checked)}
            className="h-4 w-4 rounded border-white/30"
          />
          <span className="text-sm font-semibold">Mostrar banner de ganadores en la tienda</span>
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="rounded-full bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-400 disabled:opacity-60"
        >
          Guardar publicación
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <p className="text-xs font-bold tracking-wide text-white/60 uppercase">Ganadores y premios</p>
        {placesForCount(winnersCount).map((place) => {
          const entry = winners.find((item) => item.place === place)!
          const ticket = ticketForEntry(entry)
          const placeLabel = place === 1 ? "1° Ganador" : place === 2 ? "2° Ganador" : "3° Ganador"
          return (
            <div
              key={place}
              className="rounded-xl border border-white/10 bg-white/5 p-4 sm:flex sm:flex-wrap sm:items-start sm:gap-4"
            >
              <div className="min-w-[10rem] flex-1">
                <p className="text-sm font-black text-amber-200">{placeLabel}</p>
                {entry.prize_title ? (
                  <p className="mt-1 text-xs text-white/55">Premio: {entry.prize_title}</p>
                ) : null}
                <label className="mt-3 block max-w-[8rem]">
                  <span className="text-[11px] font-semibold text-white/50">N°</span>
                  <input
                    value={entry.number_label}
                    onChange={(event) => onUpdateWinner(place, { number_label: event.target.value })}
                    onBlur={(event) => onWinnerNumberBlur(place, event.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-black/30 px-2 text-sm font-bold text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="mt-3 min-w-[12rem] flex-1 sm:mt-0">
                <p className="text-[11px] font-semibold text-white/50">Nombre</p>
                <p className="mt-1 text-sm font-semibold text-white">{entry.winner_name || "—"}</p>
                <p className="mt-2 text-[11px] font-semibold text-white/50">Teléfono</p>
                <p className="mt-1 text-sm text-white/80">{ticket?.buyer_phone ?? "—"}</p>
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 sm:mt-8">
                <input
                  type="checkbox"
                  checked={entry.delivered}
                  onChange={(event) => onUpdateWinner(place, { delivered: event.target.checked })}
                  className="h-4 w-4"
                />
                <span className="text-xs font-bold text-emerald-300">¡ENTREGADO!</span>
              </label>
            </div>
          )
        })}
      </div>

      {winningNumber && winnerTicket ? (
        <p className="mt-4 text-xs text-white/45">
          Ganador principal del cierre: N° {winningNumber} · {winnerTicket.buyer_name ?? "—"} ·{" "}
          {winnerTicket.buyer_phone ?? "—"}
        </p>
      ) : null}
    </section>
  )
}

function SummaryMetric({
  label,
  value,
  hint,
  dim,
}: {
  label: string
  value: string
  hint: string
  dim?: boolean
}) {
  return (
    <div className={`rounded-xl border border-white/10 p-3 ${dim ? "bg-black/20" : "bg-white/5"}`}>
      <p className="text-[11px] font-semibold text-white/55">{label}</p>
      <p className="mt-1 text-lg font-black tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-white/45">{hint}</p>
    </div>
  )
}

function StatCard({
  title,
  primary,
  secondary,
  tone,
}: {
  title: string
  primary: string
  secondary: string
  tone: "emerald" | "amber" | "sky"
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-100 bg-emerald-50"
      : tone === "amber"
        ? "border-amber-100 bg-amber-50"
        : "border-sky-100 bg-sky-50"
  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-xs font-semibold text-gray-600">{title}</p>
      <p className="mt-2 text-xl font-black text-gray-900">{primary}</p>
      <p className="mt-1 text-sm font-semibold text-gray-700">{secondary}</p>
    </div>
  )
}

function StatusBadge({ status }: { status: RaffleTicket["status"] }) {
  const map = {
    available: "bg-gray-100 text-gray-700",
    reserved: "bg-amber-100 text-amber-900",
    paid: "bg-emerald-100 text-emerald-900",
  } as const
  const label = { available: "Disponible", reserved: "Reservado", paid: "Pagado" }[status]
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${map[status]}`}>{label}</span>
}