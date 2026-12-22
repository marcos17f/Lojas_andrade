"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dados } from "@/lib/dados";
import { brl, formatarData } from "@/lib/datas";
import { linkWhats } from "@/lib/loja";
import { ErroApi, type OsPublica, type StatusOrdem } from "@/lib/tipos";

/** Passos do rastreio, na ordem em que o cliente os vê. */
const PASSOS: { status: StatusOrdem[]; nome: string }[] = [
  { status: ["RECEBIDO"], nome: "Recebido" },
  { status: ["ORCAMENTO", "AGUARDANDO_APROVACAO", "RECUSADO"], nome: "Orçamento" },
  { status: ["APROVADO", "EM_CONSERTO"], nome: "Em conserto" },
  { status: ["PRONTO"], nome: "Pronto" },
  { status: ["ENTREGUE"], nome: "Entregue" },
];

function quando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Link do cliente (sem senha): vê o orçamento, escolhe uma opção e aprova ou recusa, e depois acompanha o conserto. */
export default function OrdemDoCliente() {
  const { codigo } = useParams<{ codigo: string }>();
  const [os, setOs] = useState<OsPublica | null>(null);
  const [erro, setErro] = useState("");
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [confirmarRecusa, setConfirmarRecusa] = useState(false);

  const carregar = useCallback(() => {
    dados.osPublica(codigo).then((o) => {
      setOs(o);
      setErro("");
      if (o.opcoes.length === 1) setEscolhida(o.opcoes[0].id);
    }).catch((e) => setErro(e instanceof ErroApi && e.status === 404 ? "Não encontramos essa ordem de serviço. Confira o link que você recebeu." : "Não deu para abrir agora. Tente de novo em instantes."));
  }, [codigo]);
  useEffect(carregar, [carregar]);

  async function decidir(aprovar: boolean) {
    if (enviando || (aprovar && escolhida === null)) return;
    setEnviando(true);
    setErro("");
    try {
      setOs(await dados.decidirPublico(codigo, aprovar ? escolhida : null, aprovar));
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : "Não deu para enviar agora. Tente de novo.");
      carregar();
    } finally {
      setEnviando(false);
      setConfirmarRecusa(false);
    }
  }

  const passoAtual = os ? PASSOS.findIndex((p) => p.status.includes(os.situacao)) : -1;

  return (
    <div className="tema-loja min-h-svh bg-[#f4f6fb] pb-16">
      <header className="bg-white px-4 py-3 shadow-sm">
        <div className="mx-auto flex max-w-[560px] items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo local pequena */}
          <img src="/logo.jpg" alt="" className="h-9 w-auto rounded" />
          <p className="font-display text-lg leading-tight">{os?.loja ?? "Lojas Andrade"}</p>
        </div>
      </header>

      <main className="mx-auto grid max-w-[560px] gap-4 px-4 pt-5">
        {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">{erro}</p>}
        {!os && !erro && <p className="text-sm text-ink/60">Carregando…</p>}
        {os && (
          <>
            <section className="card grid gap-1 p-5">
              <p className="text-sm text-ink/60">Ordem de serviço {os.numero}</p>
              <h1 className="font-display text-2xl leading-tight">{os.aparelho ?? "Seu aparelho"}</h1>
              <p className="text-sm text-ink/70 [overflow-wrap:anywhere]">{os.defeito}</p>
              <p className="mt-2 inline-flex w-fit rounded-full bg-sky px-3 py-1 text-sm font-bold text-brand-dark">{os.situacaoTexto}</p>
              <p className="text-xs text-ink/60">
                Entrada em {formatarData(os.entrada)}
                {os.dataPrevista && os.situacao !== "ENTREGUE" && <> · previsão de pronto: <b>{formatarData(os.dataPrevista)}</b></>}
              </p>
              {os.podeDecidir && <p className="text-xs text-ink/60">O prazo começa a contar quando você aprovar o orçamento.</p>}
            </section>

            <section aria-label="Andamento" className="card p-5">
              <ol className="grid grid-cols-5 gap-1">
                {PASSOS.map((p, i) => {
                  const feito = i <= passoAtual;
                  return (
                    <li key={p.nome} className="grid justify-items-center gap-1 text-center">
                      <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${feito ? "bg-brand text-white" : "bg-black/10 text-ink/50"}`} aria-hidden>{feito ? "✓" : i + 1}</span>
                      <span className={`text-[11px] leading-tight ${i === passoAtual ? "font-bold" : "text-ink/60"}`}>{p.nome}</span>
                    </li>
                  );
                })}
              </ol>
              {os.situacao === "PRONTO" && (
                <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
                  Seu aparelho está pronto para retirada{os.endereco ? ` em ${os.endereco}` : ""}.{os.horario ? ` Funcionamos ${os.horario}.` : ""}
                </p>
              )}
            </section>

            {os.opcoes.length > 0 && (
              <section className="card grid gap-3 p-5">
                <h2 className="font-display text-xl">{os.podeDecidir ? "Escolha uma opção" : "Orçamento"}</h2>
                <ul className="grid gap-3" role={os.podeDecidir ? "radiogroup" : undefined} aria-label="Opções do orçamento">
                  {os.opcoes.map((op) => {
                    const marcada = escolhida === op.id;
                    const corpo = (
                      <>
                        <span className="flex items-start justify-between gap-2">
                          <span className="font-bold">{op.nome}</span>
                          <span className="text-lg font-bold tabular-nums">{brl(op.total)}</span>
                        </span>
                        <span className="grid gap-0.5 text-sm text-ink/70">
                          {op.itens.map((i, k) => <span key={k}>{i.quantidade > 1 ? `${i.quantidade}× ` : ""}{i.descricao}</span>)}
                        </span>
                        {op.explicacao && <span className="text-sm text-ink/80">{op.explicacao}</span>}
                        <span className="text-xs text-ink/60">
                          Prazo: {op.prazoDias} dia(s) útil(eis) após a aprovação{os.podeDecidir && <> · <b>aprovando hoje, fica pronto até {formatarData(op.prontoAte)}</b></>} · garantia de {op.garantiaDias} dias
                        </span>
                        {op.aprovada && <span className="w-fit rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">Aprovada</span>}
                      </>
                    );
                    return (
                      <li key={op.id}>
                        {os.podeDecidir ? (
                          <button role="radio" aria-checked={marcada} onClick={() => setEscolhida(op.id)}
                            className={`grid w-full gap-1.5 rounded-2xl border-2 p-4 text-left ${marcada ? "border-brand bg-sky" : "border-line bg-white"}`}>
                            {corpo}
                          </button>
                        ) : (
                          <div className="grid gap-1.5 rounded-2xl border border-line p-4">{corpo}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {os.podeDecidir && (
                  <div className="grid gap-2">
                    <button className="btn btn-blue min-h-14 text-base" disabled={enviando || escolhida === null} onClick={() => decidir(true)}>
                      {enviando ? "Enviando…" : escolhida === null ? "Escolha uma opção acima" : "Aprovar orçamento"}
                    </button>
                    {confirmarRecusa ? (
                      <div className="grid gap-2 rounded-xl bg-red-50 p-3 text-sm ring-1 ring-red-200">
                        <p>Tem certeza? A loja vai ser avisada que você não quer fazer o conserto agora.</p>
                        <div className="flex gap-2">
                          <button className="btn btn-line !min-h-11 flex-1" onClick={() => setConfirmarRecusa(false)}>Voltar</button>
                          <button className="btn !min-h-11 flex-1 bg-red-700 text-white" disabled={enviando} onClick={() => decidir(false)}>Recusar</button>
                        </div>
                      </div>
                    ) : (
                      <button className="min-h-11 text-sm font-bold text-ink/60 underline" onClick={() => setConfirmarRecusa(true)}>Não quero fazer agora</button>
                    )}
                  </div>
                )}
              </section>
            )}

            {os.fotosEntrada.length > 0 && (
              <section className="card grid gap-2 p-5">
                <h2 className="font-display text-lg">Como o aparelho chegou</h2>
                <div className="flex flex-wrap gap-2">
                  {os.fotosEntrada.map((id) => (
                    // eslint-disable-next-line @next/next/no-img-element -- foto da OS servida pela API
                    <img key={id} src={dados.urlFotoPublica(codigo, id)} alt="Foto do aparelho na entrada" className="size-24 rounded-xl object-cover ring-1 ring-line" />
                  ))}
                </div>
              </section>
            )}

            {os.linhaDoTempo.length > 0 && (
              <section className="card grid gap-2 p-5">
                <h2 className="font-display text-lg">Histórico</h2>
                <ol className="grid gap-1.5 border-l-2 border-line pl-3">
                  {os.linhaDoTempo.map((p, i) => <li key={i} className="text-sm"><span className="text-ink/50">{quando(p.em)}</span> · {p.texto}</li>)}
                </ol>
              </section>
            )}

            {os.linkRecibo && <a className="btn btn-line" href={os.linkRecibo}>Ver recibo</a>}
            {os.condicoes && <p className="whitespace-pre-wrap text-xs text-ink/60">{os.condicoes}</p>}
            <a className="btn btn-line" href={linkWhats(`Oi! Sobre a minha ordem de serviço ${os.numero}`)} target="_blank" rel="noreferrer">Falar com a loja no WhatsApp</a>
          </>
        )}
      </main>
    </div>
  );
}
