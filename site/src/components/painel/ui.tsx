"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ErroApi, type StatusGarantia } from "@/lib/tipos";

export const inputCls = "min-h-12 w-full rounded-xl border border-line bg-white px-4 text-base font-normal";

export function msgErro(e: unknown): string {
  return e instanceof ErroApi ? e.message : "Algo deu errado. Tente de novo.";
}

/** Carrega dados de uma função estável (useCallback) e deixa recarregar depois de salvar. */
export function useCarregar<T>(fn: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState("");
  const recarregar = useCallback(() => {
    fn()
      .then((d) => {
        setDados(d);
        setErro("");
      })
      .catch((e) => setErro(msgErro(e)));
  }, [fn]);
  useEffect(() => {
    recarregar();
  }, [recarregar]);
  return { dados, erro, recarregar };
}

export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-bold">
      {rotulo}
      {children}
    </label>
  );
}

export function Aviso({ texto, tipo = "erro" }: { texto: string; tipo?: "erro" | "ok" }) {
  if (!texto) return null;
  const cor = tipo === "erro" ? "bg-red-50 text-red-900 ring-red-200" : "bg-emerald-50 text-emerald-900 ring-emerald-200";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`rounded-xl p-3 text-sm ring-1 ${cor}`}>
      {texto}
    </p>
  );
}

export function Carregando({ erro }: { erro: string }) {
  return erro ? <Aviso texto={erro} /> : <p className="text-sm text-ink/60">Carregando…</p>;
}

const CORES: Record<StatusGarantia, string> = {
  VIGENTE: "bg-emerald-100 text-emerald-900",
  VENCENDO: "bg-amber/30 text-[#5b3d00]",
  VENCIDA: "bg-red-100 text-red-900",
};
const NOMES: Record<StatusGarantia, string> = { VIGENTE: "Vigente", VENCENDO: "Vencendo", VENCIDA: "Vencida" };

export function ChipGarantia({ status }: { status: StatusGarantia }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${CORES[status]}`}>{NOMES[status]}</span>;
}

export function Painel({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-[-0.01em]">{titulo}</h2>
        {acao}
      </div>
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

/** Cartão de indicador do topo das telas (estilo petshop): rótulo pequeno, número grande, nota. */
export function Kpi({ rotulo, valor, nota, tom = "bg-white", onClick }: { rotulo: string; valor: string; nota?: string; tom?: string; onClick?: () => void }) {
  const corpo = (
    <>
      <p className="text-xs font-bold uppercase tracking-wide text-ink/60">{rotulo}</p>
      <p className="mt-1 font-display text-3xl tabular-nums">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-ink/60">{nota}</p>}
    </>
  );
  const cls = `card w-full p-4 text-left ${tom}`;
  return onClick ? (
    <button onClick={onClick} className={cls}>
      {corpo}
    </button>
  ) : (
    <div className={cls}>{corpo}</div>
  );
}

export function Avatar({ nome }: { nome: string }) {
  const iniciais = nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky font-display text-sm text-brand-dark">{iniciais}</span>;
}

export function Titulo({ sub, children }: { sub: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm text-ink/60">{sub}</p>
      <h1 className="font-display text-3xl">{children}</h1>
    </div>
  );
}
