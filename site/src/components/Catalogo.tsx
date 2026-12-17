"use client";

import { useEffect, useMemo, useState } from "react";
import { brl } from "@/lib/datas";
import { dados } from "@/lib/dados";
import { linkWhats } from "@/lib/loja";
import type { Categoria, Produto } from "@/lib/tipos";

/** Ícone simples por categoria: ainda não há fotos reais dos produtos. */
function Icone({ categoria }: { categoria: string }) {
  const c = "h-14 w-14 text-brand";
  if (categoria === "Caixinha de som")
    return (
      <svg className={c} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <rect x="12" y="6" width="24" height="36" rx="8" />
        <circle cx="24" cy="29" r="7" />
        <circle cx="24" cy="15" r="2.5" />
      </svg>
    );
  if (categoria === "Relógio")
    return (
      <svg className={c} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <rect x="13" y="12" width="22" height="24" rx="7" />
        <path d="M18 12l1.5-7h9L30 12M18 36l1.5 7h9L30 36M24 19v6l4 3" />
      </svg>
    );
  if (categoria === "Acessório")
    return (
      <svg className={c} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
        <path d="M18 6v10M30 6v10M14 16h20v8a10 10 0 01-20 0v-8zM24 34v8" />
      </svg>
    );
  return (
    <svg className={c} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <rect x="13" y="4" width="22" height="40" rx="5" />
      <path d="M21 9h6" />
      {categoria === "Película" && <path d="M17 14l14 18" opacity=".5" />}
    </svg>
  );
}

export function Catalogo() {
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [filtro, setFiltro] = useState<string>("Película");
  const [erro, setErro] = useState(false);

  useEffect(() => {
    Promise.all([dados.catalogo(), dados.categoriasPublicas()])
      .then(([p, c]) => {
        setProdutos(p);
        setCategorias(c);
      })
      .catch(() => setErro(true));
  }, []);

  const nomeDe = useMemo(() => new Map(categorias.map((c) => [c.id, c.nome])), [categorias]);
  const abas = useMemo(() => {
    const comProduto = new Set((produtos ?? []).map((p) => nomeDe.get(p.categoriaId)).filter(Boolean) as string[]);
    const ordem = ["Película", "Acessório", "Caixinha de som", "Relógio", "Celular"];
    return ordem.filter((n) => comProduto.has(n)).concat([...comProduto].filter((n) => !ordem.includes(n)));
  }, [produtos, nomeDe]);
  const lista = (produtos ?? []).filter((p) => nomeDe.get(p.categoriaId) === filtro);

  return (
    <section id="produtos" className="scroll-mt-24 bg-sky py-20 sm:py-28">
      <div className="wrap">
        <span className="eyebrow">Produtos</span>
        <h2 className="mt-3 max-w-[20ch] font-display text-[clamp(30px,4.6vw,56px)] font-extrabold leading-[1.02] tracking-[-0.03em]">
          Películas, acessórios e aparelhos
        </h2>
        <p className="mt-3 max-w-[56ch] text-ink/70">
          Películas são o nosso forte. Escolha, toque em pedir e a gente separa pra você pelo WhatsApp.
        </p>

        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Categorias">
          {abas.map((n) => (
            <button
              key={n}
              role="tab"
              aria-selected={filtro === n}
              onClick={() => setFiltro(n)}
              className={`min-h-11 rounded-full px-5 text-sm font-bold transition-colors ${
                filtro === n ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line"
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {erro && <p className="mt-8 text-ink/70">Não conseguimos carregar os produtos agora. Chame a gente no WhatsApp!</p>}
        {!erro && produtos === null && (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="card h-[300px] animate-pulse bg-white/60" />
            ))}
          </ul>
        )}
        {produtos && (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((p) => (
              <li key={p.id} className="card flex flex-col overflow-hidden">
                <div className="grid h-40 place-items-center bg-gradient-to-br from-[#dbe7fb] to-[#f3f7ff]">
                  <Icone categoria={filtro} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold leading-snug">{p.nome}</h3>
                  <p className="mt-1 font-display text-2xl font-extrabold text-brand tabular-nums">{brl(p.preco)}</p>
                  <a
                    className="btn btn-blue mt-auto w-full"
                    style={{ marginTop: "20px" }}
                    href={linkWhats(`Olá! Quero pedir: ${p.nome} (${brl(p.preco)}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Pedir no WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-sm text-ink/60">Os valores podem mudar. Confirme a disponibilidade pelo WhatsApp.</p>
      </div>
    </section>
  );
}
