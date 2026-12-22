"use client";

import { useEffect, useState } from "react";
import { dados } from "@/lib/dados";
import { linkWhats } from "@/lib/loja";
import type { Categoria } from "@/lib/tipos";

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

/** Prazos de garantia vêm da configuração da loja (categorias), então nunca ficam desatualizados aqui. */
export function Garantias() {
  const [cats, setCats] = useState<Categoria[]>([]);
  useEffect(() => {
    dados
      .categoriasPublicas()
      .then((c) => setCats(c.filter((x) => x.garantiaDias > 0).sort((a, b) => b.garantiaDias - a.garantiaDias)))
      .catch(() => {});
  }, []);
  if (cats.length === 0) return null;
  return (
    <section id="garantia" className="scroll-mt-20 py-16 sm:py-24">
      <div className="wrap">
        <h2 className="rv font-display titulo-l max-w-[18ch]">
          Garantia de verdade, <span className="realce-l">sem letrinha</span>
        </h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cats.map((c, k) => (
            <li key={c.id} className="rv cat-card p-6" style={i(k)}>
              <p className="text-sm font-semibold text-[#6b7280]">{c.nome}</p>
              <p className="font-display mt-5 text-5xl leading-none text-brand">{c.garantiaDias}</p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-[#6b7280]">dias de garantia</p>
            </li>
          ))}
        </ul>
        <a className="btn btn-escuro mt-8" href="/consulta">
          Consultar minha garantia →
        </a>
      </div>
    </section>
  );
}

const MARCAS = ["Apple", "Samsung", "Motorola", "Xiaomi / Redmi", "Outra"];
const DEFEITOS = ["Tela quebrada", "Bateria fraca", "Não carrega", "Câmera", "Tampa trincada", "Outro defeito"];

function Chips({ itens, valor, set }: { itens: string[]; valor: string; set: (v: string) => void }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {itens.map((t) => (
        <button key={t} type="button" className="chip-l" aria-pressed={valor === t} onClick={() => set(valor === t ? "" : t)}>
          {t}
        </button>
      ))}
    </div>
  );
}

/** Seletor de orçamento: monta a mensagem do WhatsApp com marca e defeito. Não inventa preço. */
export function Estimador() {
  const [marca, setMarca] = useState("");
  const [defeito, setDefeito] = useState("");
  const pronto = marca && defeito;
  const mensagem = pronto ? `Olá! Quero um orçamento.\nAparelho: ${marca}\nProblema: ${defeito}` : "Olá! Quero um orçamento.";

  return (
    <section id="orcamento" className="bloco-escuro scroll-mt-20 py-16 sm:py-24">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h2 className="rv font-display titulo-l">
            Quanto fica <span className="realce-l">o conserto?</span>
          </h2>
          <p className="rv mt-5 font-semibold" style={i(1)}>
            Qual a marca?
          </p>
          <Chips itens={MARCAS} valor={marca} set={setMarca} />
          <p className="mt-6 font-semibold">O que aconteceu?</p>
          <Chips itens={DEFEITOS} valor={defeito} set={setDefeito} />
          <div className="mt-6 rounded-2xl border border-white/15 bg-white/5 p-5" aria-live="polite">
            <p className="font-semibold">{pronto ? `${marca} · ${defeito}` : "Escolha a marca e o defeito."}</p>
            <p className="mt-1 text-sm text-white/65">O orçamento sai pelo WhatsApp, sem compromisso.</p>
          </div>
          <a className="btn btn-vermelho mt-6" href={linkWhats(mensagem)} target="_blank" rel="noopener noreferrer">
            Mandar no zap →
          </a>
        </div>
        <div className="mx-auto w-[min(70vw,340px)] overflow-hidden rounded-3xl border border-white/15 shadow-[0_30px_80px_-30px_rgba(30,79,162,0.7)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/fotos/iphone-11.jpg" alt="Celular na mão, na parede com a logo da loja" loading="lazy" className="aspect-[4/5] w-full object-cover" />
        </div>
      </div>
    </section>
  );
}
