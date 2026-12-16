"use client"

import type { CSSProperties, ReactNode } from "react"

type RaffleBannerFrameProps = {
  bannerBgUrl?: string | null
  className?: string
  style?: CSSProperties
  defaultBackground: string
  children: ReactNode
}

export function RaffleBannerFrame({
  bannerBgUrl,
  className = "",
  style,
  defaultBackground,
  children,
}: RaffleBannerFrameProps) {
  const bg = bannerBgUrl?.trim() ?? ""

  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      {bg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bg} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 bg-black/65" aria-hidden />
        </>
      ) : (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: defaultBackground }}
          aria-hidden
        />
      )}
      <div className="relative z-[1]">{children}</div>
    </div>
  )
}