"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dados } from "@/lib/dados";
import { brl } from "@/lib/datas";
import { ErroApi, type PropostaPublica } from "@/lib/tipos";

const dataBr = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR");

/** Link do cliente (sem senha): vê a proposta e aceita ou recusa pelo celular. Ao aceitar, a loja gera o pedido. */
export default function PropostaDoCliente() {
  const { codigo } = useParams<{ codigo: string }>();
  const [p, setP] = useState<PropostaPublica | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmarRecusa, setConfirmarRecusa] = useState(false);

  const carregar = useCallback(() => {
    dados.propostaPublica(codigo).then((x) => { setP(x); setErro(""); })
      .catch((e) => setErro(e instanceof ErroApi && e.status === 404 ? "Não encontramos essa proposta. Confira o link que você recebeu." : "Não deu para abrir agora. Tente de novo em instantes."));
  }, [codigo]);
  useEffect(carregar, [carregar]);

  async function decidir(aceitar: boolean) {
    if (enviando) return;
    setEnviando(true);
    setErro("");
    try {
      setP(await dados.decidirProposta(codigo, aceitar));
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : "Não deu para enviar agora. Tente de novo.");
      carregar();
    } finally {
      setEnviando(false);
      setConfirmarRecusa(false);
    }
  }

  const zap = p?.whatsappLoja ? `https://wa.me/${p.whatsappLoja.startsWith("55") ? p.whatsappLoja : `55${p.whatsappLoja}`}?text=${encodeURIComponent(`Olá! Tenho uma dúvida sobre a proposta ${p.numero}.`)}` : null;
  const aberta = p?.situacao === "ABERTA" && !p.aceitaPeloCliente;

  return (
    <div className="tema-loja min-h-svh bg-[#f4f6fb] pb-16">
      <header className="bg-white px-4 py-3 shadow-sm">
        <div className="mx-auto max-w-xl">
          <p className="font-bold">{p?.loja ?? "Proposta"}</p>
          {p?.endereco && <p className="text-xs text-gray-500">{p.endereco}</p>}
        </div>
      </header>
      <main className="mx-auto grid max-w-xl gap-4 px-4 pt-5">
        {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{erro}</p>}
        {!p && !erro && <p className="text-center text-sm text-gray-500">Carregando…</p>}
        {p && (
          <>
            <section className="grid gap-1 rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-xs text-gray-500">Proposta {p.numero}</p>
              <h1 className="text-xl font-bold">{p.cliente ? `${p.cliente}, ` : ""}{p.titulo}</h1>
              {p.validade && <p className={`text-sm ${p.situacao === "VENCIDA" ? "font-semibold text-red-700" : "text-gray-600"}`}>Válida até {dataBr(p.validade)}</p>}
            </section>
            <section className="grid gap-2 rounded-2xl bg-white p-5 shadow-sm">
              <ul className="grid gap-2">
                {p.itens.map((i) => (
                  <li key={i.produtoId} className="flex justify-between gap-3 text-sm">
                    <span><b>{i.qtd}×</b> {i.nome}<span className="block text-xs text-gray-500">{brl(i.precoUnit)} cada</span></span>
                    <span className="font-semibold tabular-nums">{brl(i.qtd * i.precoUnit)}</span>
                  </li>
                ))}
              </ul>
              <p className="flex justify-between border-t border-gray-200 pt-3 text-lg font-bold"><span>Total</span><span className="tabular-nums">{brl(p.total)}</span></p>
              {p.observacoes && <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm text-gray-700">{p.observacoes}</p>}
            </section>
            {aberta && (
              <section className="grid gap-2 rounded-2xl bg-white p-5 shadow-sm">
                {confirmarRecusa ? (
                  <>
                    <p className="text-sm">Tem certeza que quer recusar a proposta?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button className="btn btn-line" onClick={() => setConfirmarRecusa(false)}>Voltar</button>
                      <button className="btn btn-line !text-red-700" disabled={enviando} onClick={() => decidir(false)}>Recusar</button>
                    </div>
                  </>
                ) : (
                  <>
                    <button className="btn btn-blue w-full" disabled={enviando} onClick={() => decidir(true)}>{enviando ? "Enviando…" : "Aceitar proposta"}</button>
                    <button className="text-sm font-semibold text-gray-500 hover:text-gray-800" onClick={() => setConfirmarRecusa(true)}>Não quero, obrigado</button>
                  </>
                )}
              </section>
            )}
            {p.aceitaPeloCliente && p.situacao === "ABERTA" && <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-800">Proposta aceita! A loja já foi avisada e vai combinar o pagamento e a entrega com você.</p>}
            {p.situacao === "ACEITA" && <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-800">Proposta aceita e pedido registrado. Obrigado!</p>}
            {p.situacao === "RECUSADA" && <p className="rounded-2xl bg-gray-100 p-4 text-center text-sm text-gray-700">Proposta recusada. Se mudar de ideia, fale com a loja.</p>}
            {p.situacao === "VENCIDA" && <p className="rounded-2xl bg-amber-50 p-4 text-center text-sm text-amber-900">Essa proposta venceu. Fale com a loja para receber uma nova.</p>}
            {zap && <a className="btn btn-line w-full" href={zap} target="_blank" rel="noreferrer">Tirar dúvida no WhatsApp</a>}
          </>
        )}
      </main>
    </div>
  );
}
