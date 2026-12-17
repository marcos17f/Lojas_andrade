"use client";

import { useEffect, useMemo, useState } from "react";
import { dados } from "@/lib/dados";
import { brl } from "@/lib/datas";
import { linkWhats } from "@/lib/loja";
import type { Categoria, Produto } from "@/lib/tipos";

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

/** Ícone por categoria enquanto o produto não tem foto própria (fotoUrl). */
function Icone({ categoria, className = "h-12 w-12" }: { categoria: string; className?: string }) {
  const c = `${className} text-brand`;
  const base = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, viewBox: "0 0 48 48", "aria-hidden": true } as const;
  if (categoria === "Caixinha de som")
    return (
      <svg className={c} {...base}>
        <rect x="12" y="6" width="24" height="36" rx="8" />
        <circle cx="24" cy="29" r="7" />
        <circle cx="24" cy="15" r="2.5" />
      </svg>
    );
  if (categoria === "Relógio")
    return (
      <svg className={c} {...base}>
        <rect x="13" y="12" width="22" height="24" rx="7" />
        <path d="M18 12l1.5-7h9L30 12M18 36l1.5 7h9L30 36M24 19v6l4 3" />
      </svg>
    );
  if (categoria === "Acessório")
    return (
      <svg className={c} {...base}>
        <path d="M18 6v10M30 6v10M14 16h20v8a10 10 0 01-20 0v-8zM24 34v8" />
      </svg>
    );
  return (
    <svg className={c} {...base}>
      <rect x="13" y="4" width="22" height="40" rx="5" />
      <path d="M21 9h6" />
      {categoria === "Película" && <path d="M17 14l14 18" opacity=".5" />}
    </svg>
  );
}

/** Categorias e produtos vêm do catálogo da loja (API ou demonstração); o pedido sai pelo WhatsApp. */
export function Loja() {
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [cats, setCats] = useState<Categoria[]>([]);
  const [filtro, setFiltro] = useState("Todos");
  const [erro, setErro] = useState(false);

  useEffect(() => {
    Promise.all([dados.catalogo(), dados.categoriasPublicas()])
      .then(([p, c]) => {
        setProdutos(p);
        setCats(c);
      })
      .catch(() => setErro(true));
  }, []);

  const comProduto = useMemo(() => cats.filter((c) => produtos?.some((p) => p.categoriaId === c.id)), [cats, produtos]);
  const nomeDe = (id: number) => cats.find((c) => c.id === id)?.nome ?? "";
  const lista = produtos?.filter((p) => filtro === "Todos" || nomeDe(p.categoriaId) === filtro) ?? [];

  function escolher(nome: string) {
    setFiltro(nome);
    document.getElementById("produtos")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      {comProduto.length > 0 && (
        <section id="categorias" className="scroll-mt-20 py-14 sm:py-20">
          <div className="wrap">
            <h2 className="rv font-display titulo-l text-center">
              Compre por <span className="realce-l">categoria</span>
            </h2>
            <p className="rv mt-2 text-center text-[#6b7280]" style={i(1)}>
              Escolha a categoria e peça direto pelo WhatsApp.
            </p>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {comProduto.map((c, k) => (
                <li key={c.id} className="rv" style={i(k)}>
                  <button type="button" onClick={() => escolher(c.nome)} className="cat-card flex w-full flex-col items-center gap-3 p-5 text-center">
                    <span className="grid size-20 place-items-center rounded-2xl bg-sky">
                      <Icone categoria={c.nome} />
                    </span>
                    <span className="font-semibold">{c.nome}</span>
                    <span className="text-sm font-semibold text-brand">Ver produtos →</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="produtos" className="scroll-mt-20 pb-16 pt-4 sm:pb-24">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="rv font-display titulo-l">
              Produtos <span className="realce-l">da loja</span>
            </h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
              {["Todos", ...comProduto.map((c) => c.nome)].map((n) => (
                <button key={n} type="button" className="chip-l" aria-pressed={filtro === n} onClick={() => setFiltro(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          {erro && <p className="mt-8 text-[#6b7280]">Não deu para carregar o catálogo agora. Chame a loja no WhatsApp.</p>}
          {!erro && !produtos && <p className="mt-8 text-[#6b7280]">Carregando produtos…</p>}
          {produtos && lista.length === 0 && <p className="mt-8 text-[#6b7280]">Nenhum produto nessa categoria por enquanto.</p>}

          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {lista.map((p, k) => (
              <li key={p.id} className="rv prod-card flex flex-col p-3 sm:p-4" style={i(k % 4)}>
                <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-sky">
                  {p.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.fotoUrl} alt={p.nome} loading="lazy" className="size-full object-cover" />
                  ) : (
                    <Icone categoria={nomeDe(p.categoriaId)} className="h-16 w-16" />
                  )}
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#6b7280]">{nomeDe(p.categoriaId)}</p>
                <h3 className="mt-1 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{p.nome}</h3>
                <p className="mt-auto pt-3 font-display text-xl tabular-nums">{brl(p.preco)}</p>
                <a
                  className="btn btn-vermelho mt-3 !min-h-10 !px-4 !text-sm"
                  href={linkWhats(`Olá! Quero o produto: ${p.nome} (${brl(p.preco)}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Pedir no zap
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
