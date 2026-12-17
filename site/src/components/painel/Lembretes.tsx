"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarData, formatarTelefone } from "@/lib/datas";
import { Aviso, Carregando, ChipGarantia, Painel, msgErro, useCarregar } from "./ui";

export function Lembretes() {
  const carregar = useCallback(async () => {
    const [lembretes, garantias] = await Promise.all([api.lembretes(), api.garantias()]);
    return { lembretes, garantias };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [msg, setMsg] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  async function marcar(id: number) {
    setMsg("");
    try {
      await api.marcarEnviado(id);
      recarregar();
    } catch (e) {
      setMsg(msgErro(e));
    }
  }

  return (
    <div className="grid gap-4">
      <Painel titulo="Lembretes de garantia">
        <p className="text-sm text-ink/70">
          Garantias perto de vencer. Toque em &quot;Abrir no WhatsApp&quot;, envie a mensagem e depois marque como enviado para não repetir.
        </p>
        <Aviso texto={msg} />
        {dados.lembretes.length === 0 && <p className="text-ink/70">Nenhum lembrete pendente.</p>}
        <ul className="grid gap-3">
          {dados.lembretes.map((l) => (
            <li key={l.garantiaId} className="grid gap-3 rounded-xl border border-line p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-bold [overflow-wrap:anywhere]">{l.clienteNome}</p>
                <p className="text-sm text-ink/70">vence em {formatarData(l.fim)}</p>
              </div>
              <p className="rounded-xl bg-sky p-3 text-sm [overflow-wrap:anywhere]">{l.mensagem}</p>
              {l.semTelefone ? (
                <p className="text-sm font-bold text-red-800">Sem telefone cadastrado: peça o WhatsApp ao cliente em Clientes.</p>
              ) : (
                <p className="text-sm tabular-nums text-ink/70">{formatarTelefone(l.whatsapp)}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {l.link && (
                  <a className="btn btn-blue !min-h-11" href={l.link} target="_blank" rel="noopener noreferrer">
                    Abrir no WhatsApp
                  </a>
                )}
                <button className="btn btn-line !min-h-11" onClick={() => marcar(l.garantiaId)}>
                  Marcar como enviado
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Painel>
      <Painel titulo="Todas as garantias">
        <ul className="grid gap-2">
          {dados.garantias.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {g.descricao} · <span className="font-mono">{g.codigo}</span> · até {formatarData(g.fim)}
              </span>
              <ChipGarantia status={g.status} />
            </li>
          ))}
        </ul>
      </Painel>
    </div>
  );
}
