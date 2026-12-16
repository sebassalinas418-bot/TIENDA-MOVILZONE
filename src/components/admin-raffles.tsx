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
import { formatRaffleNumberLabel, RAFFLE_STATUSES, type Raffle, type RaffleTicket } from "@/types/raffle"

type TicketFilter = "all" | "available" | "reserved" | "paid"

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })

function emptyForm() {
  return {
    title: "",
    description: "",
    image_url: "",
    ticket_price: 1000,
    total_numbers: 100,
    draw_date_local: "",
    alias_transferencia: "",
    whatsapp_number: "",
    status: "active" as Raffle["status"],
    winning_number: "",
  }
}

export function AdminRaffles() {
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
  const imageRef = useRef<StoreProductImageFieldHandle>(null)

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
      ticket_price: raffle.ticket_price,
      total_numbers: raffle.total_numbers,
      draw_date_local: toDatetimeLocalValue(raffle.draw_date),
      alias_transferencia: raffle.alias_transferencia,
      whatsapp_number: raffle.whatsapp_number,
      status: raffle.status,
      winning_number: raffle.winning_number ?? "",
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

  async function onCreate() {
    setSaving(true)
    setError(null)
    try {
      const image_url = await persistImageUrl()
      const draw_date = datetimeLocalToIso(form.draw_date_local)
      if (!form.title.trim() || !draw_date) {
        throw new Error("Completá título y fecha del sorteo.")
      }
      await postRaffleAdmin({
        action: "create",
        title: form.title.trim(),
        description: form.description.trim(),
        image_url,
        ticket_price: Number(form.ticket_price),
        total_numbers: Number(form.total_numbers),
        alias_transferencia: form.alias_transferencia.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        draw_date,
        status: form.status,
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
      const draw_date = datetimeLocalToIso(form.draw_date_local)
      if (!draw_date) throw new Error("Falta la fecha del sorteo.")
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: selectedRaffle.id,
        title: form.title.trim(),
        description: form.description.trim(),
        image_url,
        ticket_price: Number(form.ticket_price),
        alias_transferencia: form.alias_transferencia.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        draw_date,
        status: form.status,
        winning_number: form.winning_number.trim() || null,
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.")
    } finally {
      setSaving(false)
    }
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

      {selectedRaffleId !== "new" ? (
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

      {selectedRaffle ? (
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

      {selectedRaffle ? (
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