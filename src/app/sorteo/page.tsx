import type { Metadata } from "next"
import { RaffleSorteoView } from "@/components/raffle-sorteo-view"
import { SiteFrame } from "@/components/site-frame"

export const metadata: Metadata = {
  title: "Sorteo · Movil zone",
  description: "Participá en el sorteo digital de Movil Zone. Elegí tu número y reservá online.",
}

export default function SorteoPage() {
  return (
    <SiteFrame hideFooter>
      <RaffleSorteoView />
    </SiteFrame>
  )
}