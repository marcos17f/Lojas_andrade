"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarData } from "@/lib/datas";
import { Aviso, Campo, Carregando, Kpi, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

const MODELOS = [
  { nome: "Promoção de película", titulo: "Promoção de películas", texto: "Olá! Esta semana a película 3D está com instalação grátis na Lojas Andrade. Venha aproveitar!" },
  { nome: "Revisão pós-reparo", titulo: "Revisão do seu aparelho", texto: "Olá! Faz um tempo que consertamos seu celular. Quer uma revisão gratuita para garantir que está tudo certo?" },
  { nome: "Acessórios novos", titulo: "Chegaram acessórios novos", texto: "Olá! Chegaram carregadores, capinhas e caixinhas de som novas na Lojas Andrade. Passe aqui para ver!" },
];

/** Promoções pelo WhatsApp só para quem aceitou receber (LGPD). Em demonstração nada é enviado de verdade. */
export function Campanhas() {
  const carregar = useCallback(async () => {
    const [lista, publico] = await Promise.all([api.campanhas(), api.publicoCampanha()]);
    return { lista, publico };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [falha, setFalha] = useState("");
  const [ok, setOk] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  async function enviar() {
    setFalha("");
    try {
      const c = await api.criarCampanha({ titulo, texto });
      setOk(`Campanha "${c.titulo}" criada para ${c.destinatarios} cliente(s).`);
      setTitulo("");
      setTexto("");
      setConfirmando(false);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
      setConfirmando(false);
    }
  }

  return (
    <div className="grid gap-4">
      <Titulo sub="Comunicação e vendas">Campanhas & Promo</Titulo>
      <ul className="grid grid-cols-2 gap-4">
        <li><Kpi rotulo="Podem receber" valor={String(dados.publico.length)} nota="com WhatsApp e consentimento" tom="bg-sky" /></li>
        <li><Kpi rotulo="Campanhas feitas" valor={String(dados.lista.length)} nota="nesta sessão" /></li>
      </ul>
      <Painel titulo="Nova campanha">
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          {MODELOS.map((m) => (
            <button key={m.nome} type="button" className="min-h-10 rounded-full border-2 border-sky bg-white px-4" onClick={() => { setTitulo(m.titulo); setTexto(m.texto); setConfirmando(false); }}>
              {m.nome}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setOk(""); setConfirmando(true); }} className="grid gap-3">
          <Campo rotulo="Título (só para você)">
            <input className={inputCls} value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
          </Campo>
          <Campo rotulo="Mensagem">
            <textarea className={`${inputCls} min-h-28 py-3`} value={texto} onChange={(e) => setTexto(e.target.value)} required />
          </Campo>
          <p className="text-sm text-ink/60">O envio automático pelo WhatsApp ainda não está ligado: a campanha fica registrada para os clientes que aceitaram receber.</p>
          <Aviso texto={falha} />
          <Aviso tipo="ok" texto={ok} />
          {confirmando ? (
            <div className="grid gap-2 rounded-xl bg-amber/20 p-3 text-sm">
              <p className="font-bold">Registrar a campanha para {dados.publico.length} cliente(s)?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-blue !min-h-11" onClick={enviar}>Confirmar</button>
                <button type="button" className="btn btn-line !min-h-11" onClick={() => setConfirmando(false)}>Voltar</button>
              </div>
            </div>
          ) : (
            <button className="btn btn-blue">Revisar e registrar</button>
          )}
        </form>
      </Painel>
      <Painel titulo="Campanhas enviadas">
        {dados.lista.length === 0 && <p className="text-ink/70">Nenhuma campanha ainda.</p>}
        <ul className="grid gap-2">
          {dados.lista.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-line p-3 text-sm">
              <span className="font-bold">{c.titulo}</span>
              <span>{formatarData(c.data)} · {c.destinatarios} cliente(s)</span>
            </li>
          ))}
        </ul>
      </Painel>
    </div>
  );
}
