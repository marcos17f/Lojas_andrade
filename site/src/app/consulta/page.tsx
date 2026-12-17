"use client";

import { useState } from "react";
import { Cabecalho } from "@/components/loja/Cabecalho";
import { Rodape } from "@/components/loja/Secoes";
import { dados } from "@/lib/dados";
import { formatarData } from "@/lib/datas";
import { linkWhats } from "@/lib/loja";
import { ErroApi, type ConsultaResposta } from "@/lib/tipos";

const TEXTO = {
  VIGENTE: { titulo: "Garantia vigente", cor: "bg-emerald-50 text-emerald-900 ring-emerald-200" },
  VENCENDO: { titulo: "Garantia perto de vencer", cor: "bg-amber/20 text-[#5b3d00] ring-amber" },
  VENCIDA: { titulo: "Garantia vencida", cor: "bg-red-50 text-red-900 ring-red-200" },
} as const;

export default function Consulta() {
  const [codigo, setCodigo] = useState("");
  const [fim4, setFim4] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [resultado, setResultado] = useState<ConsultaResposta | null>(null);
  const [erro, setErro] = useState("");

  async function consultar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setResultado(null);
    setCarregando(true);
    try {
      setResultado(await dados.consultar(codigo.trim(), fim4));
    } catch (x) {
      setErro(x instanceof ErroApi ? x.message : "Não deu para consultar agora. Tente de novo.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="tema-loja">
      <Cabecalho />
      <main className="min-h-[70svh] pb-20 pt-12">
        <div className="wrap max-w-[620px]">
          <span className="eyebrow">Garantia</span>
          <h1 className="mt-3 font-display text-[clamp(30px,5vw,52px)] leading-[1.05]">
            Consultar minha garantia
          </h1>
          <p className="mt-3 text-ink/70">Digite o código que está no seu comprovante e os 4 últimos dígitos do telefone cadastrado.</p>

          <form onSubmit={consultar} className="card mt-8 grid gap-4 p-6">
            <label className="grid gap-1.5 text-sm font-bold">
              Código da garantia
              <input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={8}
                required
                placeholder="Ex.: K7M2QX4P"
                className="min-h-12 rounded-xl border border-line bg-white px-4 font-mono tracking-widest"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              4 últimos dígitos do telefone
              <input
                value={fim4}
                onChange={(e) => setFim4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                autoComplete="off"
                required
                pattern="\d{4}"
                placeholder="0000"
                className="min-h-12 rounded-xl border border-line bg-white px-4 tracking-widest"
              />
            </label>
            <button className="btn btn-vermelho" disabled={carregando || codigo.length < 4 || fim4.length !== 4}>
              {carregando ? "Consultando…" : "Consultar"}
            </button>
          </form>

          <div aria-live="polite" className="mt-6">
            {erro && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-900 ring-1 ring-red-200">{erro}</p>}
            {resultado && (
              <div className={`rounded-2xl p-5 ring-1 ${TEXTO[resultado.status].cor}`}>
                <p className="font-display text-xl font-extrabold">{TEXTO[resultado.status].titulo}</p>
                <p className="mt-1">{resultado.item}</p>
                <p className="mt-1 text-sm">Vale até {formatarData(resultado.fim)}.</p>
                <a
                  className="btn btn-vermelho mt-4"
                  href={linkWhats(`Olá! Preciso acionar a garantia: ${resultado.item}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Acionar garantia no WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      </main>
      <Rodape />
    </div>
  );
}
