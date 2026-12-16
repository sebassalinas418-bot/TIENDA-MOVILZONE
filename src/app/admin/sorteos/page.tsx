"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AdminRaffles } from "@/components/admin-raffles"
import { SiteFrame } from "@/components/site-frame"
import { useAdminAccess } from "@/lib/admin-access"
import { postRaffleAdmin } from "@/lib/raffles/admin-client"
import { winnersPodiumPublicReady } from "@/lib/raffles/winners"
import type { Raffle } from "@/types/raffle"

type ActiveHomePayload = {
  ok: boolean
  raffle: Raffle | null
  latestFinishedRaffle?: Raffle | null
}

type HomeBannerItem =
  | { kind: "active"; raffle: Raffle }
  | { kind: "winners"; raffle: Raffle }

function HomeSorteoBannersBar({ onChanged }: { onChanged: () => void }) {
  const [items, setItems] = useState<HomeBannerItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyKind, setBusyKind] = useState<HomeBannerItem["kind"] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const response = await fetch("/api/raffles/active", { cache: "no-store" })
      const data = (await response.json()) as ActiveHomePayload
      if (!data.ok) {
        setItems([])
        return
      }

      const next: HomeBannerItem[] = []
      const active = data.raffle?.status === "active" ? data.raffle : null
      if (active) {
        next.push({ kind: "active", raffle: active })
      }

      const hasActiveOnHome = Boolean(active)
      const finished = data.latestFinishedRaffle ?? null
      if (
        finished &&
        !hasActiveOnHome &&
        winnersPodiumPublicReady(
          finished.show_winners_banner,
          finished.status,
          finished.winners,
          finished.winners_count
        )
      ) {
        next.push({ kind: "winners", raffle: finished })
      }

      setItems(next)
    } catch {
      setError("No se pudo leer el estado de la Home.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function dismissActive(raffle: Raffle) {
    const ok = window.confirm(
      `¿Quitar el banner de sorteo activo de inicio?\n\n"${raffle.title}" pasará a estado pausado. Podés reactivarlo desde el admin.`
    )
    if (!ok) return
    setBusyKind("active")
    setError(null)
    try {
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: raffle.id,
        status: "paused",
      })
      await load()
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo dar de baja el banner activo.")
    } finally {
      setBusyKind(null)
    }
  }

  async function dismissWinners(raffle: Raffle) {
    setBusyKind("winners")
    setError(null)
    try {
      await postRaffleAdmin({
        action: "update_raffle",
        raffleId: raffle.id,
        show_winners_banner: false,
      })
      await load()
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo ocultar el banner de ganadores.")
    } finally {
      setBusyKind(null)
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-gray-200 bg-gray-50/90 px-3 py-2.5 sm:px-4 sm:py-3">
      <p className="text-[10px] font-bold tracking-[0.14em] text-gray-500 uppercase">Banners activos en inicio</p>
      {loading ? (
        <p className="mt-1.5 text-xs text-gray-500">Comprobando Home…</p>
      ) : items.length === 0 ? (
        <p className="mt-1.5 text-sm text-gray-500">No hay banners de sorteo publicados en inicio.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
          {items.map((item) => (
            <li
              key={`${item.kind}-${item.raffle.id}`}
              className="flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-lg border border-white bg-white px-3 py-2 shadow-sm sm:min-w-[18rem] sm:flex-initial"
            >
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black tracking-wide uppercase ${
                  item.kind === "active"
                    ? "bg-cyan-100 text-cyan-900"
                    : "bg-amber-100 text-amber-950"
                }`}
              >
                {item.kind === "active" ? "Banner sorteo activo" : "Banner ganadores en inicio"}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">
                {item.raffle.title}
              </span>
              <button
                type="button"
                disabled={busyKind !== null}
                onClick={() =>
                  void (item.kind === "active" ? dismissActive(item.raffle) : dismissWinners(item.raffle))
                }
                className="shrink-0 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
              >
                {busyKind === item.kind ? "Guardando…" : "Dar de baja de inicio"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="mt-2 text-xs font-semibold text-rose-700">{error}</p> : null}
    </section>
  )
}

export default function AdminSorteosPage() {
  const router = useRouter()
  const { isAdmin, ready } = useAdminAccess()
  const [createNewSignal, setCreateNewSignal] = useState(0)
  const [adminRefreshSignal, setAdminRefreshSignal] = useState(0)

  useEffect(() => {
    if (!ready) return
    if (!isAdmin) router.replace("/")
  }, [isAdmin, ready, router])

  if (!ready) {
    return (
      <SiteFrame>
        <div className="min-h-40" />
      </SiteFrame>
    )
  }

  if (!isAdmin) {
    return (
      <SiteFrame>
        <div className="mx-auto w-full max-w-3xl px-4 py-16">
          <h1 className="text-2xl font-bold">No autorizado</h1>
          <Link href="/" className="mt-6 inline-flex rounded-full bg-sky-500 px-4 py-2 text-sm font-bold text-white">
            Volver a la tienda
          </Link>
        </div>
      </SiteFrame>
    )
  }

  return (
    <SiteFrame hideFooter>
      <header className="border-b border-gray-100 bg-white/90">
        <div className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-6 sm:py-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-sky-600 uppercase sm:text-xs">
            Administración
          </p>
          <h1 className="mt-0.5 text-lg font-bold tracking-tight text-neutral-950 sm:mt-2 sm:text-3xl">
            Sorteos
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600 sm:mt-3">
            Creá sorteos, confirmá pagos por transferencia y liberá números sin cobro. No modifica pedidos ni
            catálogo.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/admin"
              className="rounded-full bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              Volver al panel
            </Link>
            <Link
              href="/sorteo"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
            >
              Ver página pública
            </Link>
            <button
              type="button"
              onClick={() => setCreateNewSignal((value) => value + 1)}
              className="rounded-full bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-400"
            >
              + Crear nuevo sorteo
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <HomeSorteoBannersBar onChanged={() => setAdminRefreshSignal((value) => value + 1)} />
        <AdminRaffles createNewSignal={createNewSignal} refreshSignal={adminRefreshSignal} />
      </div>
    </SiteFrame>
  )
}