"use client";

import { useEffect, useState } from "react";
import { dados } from "@/lib/dados";
import { linkWhats } from "@/lib/loja";
import type { Categoria } from "@/lib/tipos";
import { Mascote } from "./Mascote";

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
    <section id="garantia" className="sec-azul scroll-mt-4 py-20 sm:py-28">
      <div className="wrap">
        <h2 className="rv font-display titulo-g max-w-[16ch]">
          Garantia de verdade, <span className="realce">sem letrinha</span>
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cats.map((c, k) => (
            <li key={c.id} className="rv card p-6" style={i(k)}>
              <p className="text-sm font-semibold text-white/70">{c.nome}</p>
              <p className="font-display mt-6 text-4xl leading-none">{c.garantiaDias}</p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-white/70">dias de garantia</p>
            </li>
          ))}
        </ul>
        <a className="btn btn-branco mt-8" href="/consulta">
          Consultar minha garantia →
        </a>
      </div>
    </section>
  );
}

const MARCAS = ["Apple", "Samsung", "Motorola", "Xiaomi / Redmi", "Outra"];
const DEFEITOS = ["Tela quebrada", "Bateria fraca", "Não carrega", "Câmera", "Tampa trincada", "Outro defeito"];

/** Seletor de orçamento: monta a mensagem do WhatsApp com marca e defeito. Não inventa preço. */
export function Estimador() {
  const [marca, setMarca] = useState("");
  const [defeito, setDefeito] = useState("");
  const pronto = marca && defeito;
  const mensagem = pronto ? `Olá! Quero um orçamento.\nAparelho: ${marca}\nProblema: ${defeito}` : "Olá! Quero um orçamento.";

  const Chips = ({ itens, valor, set }: { itens: string[]; valor: string; set: (v: string) => void }) => (
    <div className="mt-3 flex flex-wrap gap-2">
      {itens.map((t) => (
        <button key={t} type="button" className="chip" aria-pressed={valor === t} onClick={() => set(valor === t ? "" : t)}>
          {t}
        </button>
      ))}
    </div>
  );

  return (
    <section id="orcamento" className="sec-preta scroll-mt-4 py-20 sm:py-28">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="rv font-display titulo-g">
            Quanto fica <span className="realce">o conserto?</span>
          </h2>
          <p className="rv mt-5 font-semibold" style={i(1)}>
            Qual a marca?
          </p>
          <Chips itens={MARCAS} valor={marca} set={setMarca} />
          <p className="mt-6 font-semibold">O que aconteceu?</p>
          <Chips itens={DEFEITOS} valor={defeito} set={setDefeito} />
          <div className="mt-6 rounded-[20px] border border-white/15 bg-white/5 p-5" aria-live="polite">
            <p className="font-semibold">{pronto ? `${marca} · ${defeito}` : "Escolha a marca e o defeito."}</p>
            <p className="mt-1 text-sm text-white/65">O orçamento sai pelo WhatsApp, sem compromisso.</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a className="btn btn-branco" href={linkWhats(mensagem)} target="_blank" rel="noopener noreferrer">
              Mandar no zap →
            </a>
            <a className="btn btn-contorno" href="#servicos">
              Ver serviços
            </a>
          </div>
        </div>
        <div className="mx-auto w-[min(54vw,300px)]">
          <Mascote className="flutua w-full" acenando={false} />
        </div>
      </div>
    </section>
  );
}
