"use client";

import { useEffect, useRef } from "react";

const VIDEOS = [
  { id: "redmi", t: "Lançamentos", d: "Celulares novos, lacrados e com nota." },
  { id: "cameras", t: "Câmeras Wi-Fi", d: "Para vigiar a casa ou a loja pelo celular." },
  { id: "fones", t: "Fones de ouvido", d: "Bluetooth e com fio, para todo gosto." },
];

const FOTOS = [
  ["iphone-13", "iPhone 13 Pro Max"],
  ["capinhas", "Capinhas coloridas"],
  ["samsung", "Samsung Galaxy"],
  ["carregador", "Carregador com 7 meses de garantia"],
  ["iphone-11", "iPhone 11"],
  ["pulseiras", "Pulseiras para celular"],
  ["redmi", "Redmi"],
  ["cabos", "Cabos USB e Lightning"],
  ["troca-de-vidro", "Troca de vidro realizada"],
  ["iphone-12", "iPhone 12 na caixa"],
] as const;

/** Toca só enquanto está na tela (poupa bateria) e não toca com "reduzir movimento" ligado: fica o pôster. */
function Loop({ id, titulo }: { id: string; titulo: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      src={`/media/videos/${id}.mp4`}
      poster={`/media/videos/${id}.jpg`}
      muted
      loop
      playsInline
      preload="none"
      aria-label={titulo}
      className="aspect-[9/16] w-full rounded-2xl bg-ink object-cover"
    />
  );
}

export function Bancada() {
  return (
    <section id="bancada" aria-labelledby="bancada-t" className="scroll-mt-4 pb-20 sm:pb-28">
      <div className="wrap">
        <span className="eyebrow">Direto da bancada</span>
        <h2 id="bancada-t" className="mt-3 max-w-[20ch] font-display text-[clamp(26px,3.6vw,44px)] font-extrabold leading-[1.05] tracking-[-0.03em]">
          Veja como a gente trabalha
        </h2>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {VIDEOS.map((v) => (
            <li key={v.id} className="card overflow-hidden p-3">
              <Loop id={v.id} titulo={v.t} />
              <h3 className="mt-3 font-display text-lg font-bold">{v.t}</h3>
              <p className="text-sm text-ink/70">{v.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Vitrine() {
  const lista = (oculta: boolean) => (
    <ul className="flex gap-4 pr-4" aria-hidden={oculta || undefined}>
      {FOTOS.map(([id, alt]) => (
        <li key={id} className="h-[340px] w-[272px] shrink-0 overflow-hidden rounded-2xl bg-sky">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/media/fotos/${id}.jpg`} alt={oculta ? "" : alt} loading="lazy" className="size-full object-cover" />
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Na vitrine" className="pb-20 sm:pb-28">
      <div className="wrap">
        <span className="eyebrow">Na vitrine</span>
        <h2 className="mt-3 font-display text-[clamp(26px,3.6vw,44px)] font-extrabold leading-[1.05] tracking-[-0.03em]">Celulares e acessórios</h2>
      </div>
      <div className="marquee mt-8">
        <div className="marquee-trilho">
          {lista(false)}
          {lista(true)}
        </div>
      </div>
    </section>
  );
}
