"use client"

import Link from "next/link"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { AdminRaffles } from "@/components/admin-raffles"
import { SiteFrame } from "@/components/site-frame"
import { useAdminAccess } from "@/lib/admin-access"

export default function AdminSorteosPage() {
  const router = useRouter()
  const { isAdmin, ready } = useAdminAccess()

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
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <AdminRaffles />
      </div>
    </SiteFrame>
  )
}