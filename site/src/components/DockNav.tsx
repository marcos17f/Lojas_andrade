"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import "./dock.css"

export type DockItem = { title: string; desc: string; href: string; img: string }
export type DockPanel =
  | { type: "split"; items: DockItem[] }
  | { type: "cards"; items: DockItem[] }
  | { type: "entries"; label: string; allHref: string; allLabel: string; items: DockItem[] }
export type DockTab = { label: string; href?: string; panel?: DockPanel }
export type DockCta = { label: string; href: string; external?: boolean }

const WIDTH = { split: 640, cards: 520, entries: 440 } as const

export default function DockNav({ brand, tabs, cta, extra }: { brand?: { label: string; href: string }; tabs: DockTab[]; cta: DockCta; extra?: ReactNode }) {
  const [open, setOpen] = useState<number | null>(null)
  const [hover, setHover] = useState(0)
  const [mob, setMob] = useState(false)
  const [mt, setMt] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const tab = open !== null ? tabs[open] : null
  const panel = tab?.panel

  useEffect(() => {
    if (open === null && !mob) return
    const away = (e: Event) => ref.current && !ref.current.contains(e.target as Node) && (setOpen(null), setMob(false))
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(null), setMob(false))
    const close = () => !mob && setOpen(null)
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", esc)
    window.addEventListener("scroll", close, { passive: true })
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", esc)
      window.removeEventListener("scroll", close)
    }
  }, [open, mob])

  const go = () => { setOpen(null); setMob(false) }

  return (
    <div className="dk-wrap">
      <div ref={ref} className={`dk${panel ? " dk-open" : ""}${mob ? " dk-mob" : ""}${extra ? " dk-has-extra" : ""}`} style={{ ["--dk-w" as string]: panel ? `${WIDTH[panel.type]}px` : undefined }}>
        <div className="dk-bar" role="navigation" aria-label="Principal">
          {brand && <a className="dk-brand" href={brand.href} onClick={go}>{brand.label}</a>}
          {tabs.map((t, i) =>
            t.panel ? (
              <button
                key={t.label}
                type="button"
                className={`dk-tab${open === i ? " on" : ""}`}
                aria-expanded={open === i}
                onClick={() => { setHover(0); setOpen(open === i ? null : i) }}
              >
                {t.label}
                <svg className="dk-chev" width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            ) : (
              <a key={t.label} className="dk-tab" href={t.href} onClick={go}>{t.label}</a>
            ),
          )}
          <button type="button" className="dk-menubtn" aria-expanded={mob} onClick={() => { setMob(!mob); setOpen(null); setMt(null) }}>
            {mob ? "Fechar" : "Menu"}
            <svg className="dk-chev" width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {extra}
          <a className="dk-cta" href={cta.href} onClick={go} {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{cta.label}</a>
        </div>

        <div className="dk-body" aria-hidden={!panel}>
          <div className="dk-inner">
            {panel?.type === "split" && (
              <div key={`s${open}`} className="dk-split dk-in">
                <ul>
                  {panel.items.map((it, i) => (
                    <li key={it.title}>
                      <a className={hover === i ? "on" : ""} href={it.href} onClick={go} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}>
                        <span><b>{it.title}</b><small>{it.desc}</small></span>
                        <i aria-hidden="true">→</i>
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="dk-prev">
                  {panel.items.map((it, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={it.img} src={it.img} alt="" className={hover === i ? "on" : ""} />
                  ))}
                  <em className="dk-arrow" aria-hidden="true">↗</em>
                  <span className="dk-count">{String(hover + 1).padStart(2, "0")} / {String(panel.items.length).padStart(2, "0")}</span>
                </div>
              </div>
            )}

            {panel?.type === "cards" && (
              <div key={`c${open}`} className="dk-cards dk-in">
                {panel.items.map((it) => (
                  <a key={it.title} href={it.href} onClick={go} style={{ backgroundImage: `url(${it.img})` }}>
                    <em className="dk-arrow" aria-hidden="true">↗</em>
                    <span><b>{it.title}</b><small>{it.desc}</small></span>
                  </a>
                ))}
              </div>
            )}

            {panel?.type === "entries" && (
              <div key={`e${open}`} className="dk-entries dk-in">
                <header><span>{panel.label}</span><a href={panel.allHref} onClick={go}>{panel.allLabel} ↗</a></header>
                {panel.items.map((it) => (
                  <a key={it.title} href={it.href} onClick={go}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.img} alt="" />
                    <span><b>{it.title}</b><small>{it.desc}</small></span>
                    <i aria-hidden="true">↗</i>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="dk-mbody">
          <div className="dk-minner">
            {tabs.map((t, i) =>
              t.panel ? (
                <div key={t.label} className="dk-mgrp">
                  <button type="button" className={`dk-mrow${mt === i ? " on" : ""}`} aria-expanded={mt === i} onClick={() => setMt(mt === i ? null : i)}>
                    {t.label}
                    <svg className="dk-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                  <div className={`dk-msub${mt === i ? " on" : ""}`}>
                    <div>
                      {t.panel.items.map((it) => (
                        <a key={it.title} className="dk-mitem" href={it.href} onClick={go}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.img} alt="" loading="lazy" />
                          <span><b>{it.title}</b><small>{it.desc}</small></span>
                          <i aria-hidden="true">↗</i>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <a key={t.label} className="dk-mrow" href={t.href} onClick={go}>{t.label}<i aria-hidden="true">↗</i></a>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
