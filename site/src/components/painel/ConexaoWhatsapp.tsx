"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { ConexaoWhatsapp as Status } from "@/lib/tipos";
import { Aviso, Titulo, msgErro } from "./ui";

const SELO: Record<string, { texto: string; cor: string }> = {
  open: { texto: "Conectado", cor: "bg-emerald-100 text-emerald-800" },
  connecting: { texto: "Conectando…", cor: "bg-amber-100 text-amber-800" },
  close: { texto: "Aguardando conexão", cor: "bg-amber-100 text-amber-800" },
};
// o QR do WhatsApp vence em ~40 s; enquanto ele está na tela, o estado é conferido sozinho
const CONFERE_MS = 5_000;
const RENOVA_QR_MS = 30_000;

/** Conexão do WhatsApp da loja pela Evolution: estado da instância, QR para parear e desconectar. Só o dono. */
export function ConexaoWhatsapp() {
  const [status, setStatus] = useState<Status | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [semQr, setSemQr] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const verificar = useCallback(() => {
    api.whatsappStatus()
      .then((s) => {
        setStatus(s);
        setErro("");
        if (s.estado === "open") setQr(null);
      })
      .catch((e) => setErro(msgErro(e)));
  }, []);
  useEffect(verificar, [verificar]);

  const gerarQr = useCallback(async () => {
    setOcupado(true);
    setOk("");
    try {
      const r = await api.whatsappQr();
      if (r.conectado) {
        setQr(null);
        setOk("O WhatsApp já está conectado.");
      } else {
        setQr(r.base64);
        setSemQr(!r.base64);
      }
      verificar();
    } catch (e) {
      setErro(msgErro(e));
    } finally {
      setOcupado(false);
    }
  }, [verificar]);

  useEffect(() => {
    if (!qr) return;
    const confere = setInterval(verificar, CONFERE_MS);
    const renova = setInterval(gerarQr, RENOVA_QR_MS);
    return () => {
      clearInterval(confere);
      clearInterval(renova);
    };
  }, [qr, verificar, gerarQr]);

  async function desconectar() {
    if (!window.confirm("Desconectar o WhatsApp da loja? A agente para de receber e enviar mensagens até parear de novo pelo QR.")) return;
    setOcupado(true);
    setOk("");
    try {
      await api.whatsappDesconectar();
      setOk("WhatsApp desconectado. Gere um novo QR para parear.");
      verificar();
    } catch (e) {
      setErro(msgErro(e));
    } finally {
      setOcupado(false);
    }
  }

  const selo = status?.estado ? SELO[status.estado] ?? { texto: status.estado, cor: "bg-black/5 text-ink/70" } : null;
  const conectado = status?.estado === "open";

  return (
    <div className="grid max-w-3xl gap-4">
      <Titulo sub="Ligue o número da loja à Evolution API para enviar e receber mensagens pelo painel.">Conexão WhatsApp</Titulo>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />

      {!status ? (
        !erro && <p className="text-ink/60">Carregando…</p>
      ) : !status.configurado ? (
        <section className="rounded-2xl bg-white p-6 ring-1 ring-line">
          <p className="font-bold">WhatsApp ainda não configurado.</p>
          <p className="mt-1 text-sm text-ink/65">
            Defina <code className="rounded bg-black/5 px-1">EVOLUTION_URL</code>, <code className="rounded bg-black/5 px-1">EVOLUTION_API_KEY</code>,{" "}
            <code className="rounded bg-black/5 px-1">EVOLUTION_INSTANCIA</code> e <code className="rounded bg-black/5 px-1">EVOLUTION_WEBHOOK_TOKEN</code> na API e reinicie.
          </p>
        </section>
      ) : (
        <section className="grid gap-5 rounded-2xl bg-white p-6 ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-extrabold">WhatsApp da loja</p>
                {selo && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${selo.cor}`}>{selo.texto}</span>}
              </div>
              <p className="mt-1 break-all text-sm text-ink/65">
                Servidor: <b>{status.servidor}</b> · Instância: <b>{status.instancia}</b>
              </p>
            </div>
            <button type="button" onClick={verificar} className="btn btn-line !min-h-11">Verificar</button>
          </div>

          {conectado ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink/65">Tudo certo: o número está conectado e pronto para enviar e receber mensagens.</p>
              <button type="button" onClick={desconectar} disabled={ocupado} className="btn btn-line !min-h-11 text-red-700">
                {ocupado ? "Desconectando…" : "Desconectar / parear outro número"}
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid min-h-60 place-items-center rounded-2xl border-2 border-dashed border-line p-4">
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL gerada pela Evolution
                  <img src={qr} alt="QR Code para conectar o WhatsApp da loja" className="size-56" />
                ) : semQr ? (
                  <p className="text-center text-sm text-ink/60">A Evolution não devolveu um QR agora. Tente de novo em alguns segundos.</p>
                ) : (
                  <button type="button" onClick={gerarQr} disabled={ocupado} className="btn btn-blue">{ocupado ? "Gerando…" : "Gerar QR Code"}</button>
                )}
              </div>
              <ol className="grid content-start gap-2 text-sm text-ink/75">
                <li className="font-bold text-ink">Como conectar, em 3 passos:</li>
                <li>1. Abra o <b>WhatsApp</b> no celular da loja.</li>
                <li>2. Menu <b>⋮</b> (Android) ou <b>Configurações</b> (iPhone) → <b>Aparelhos conectados</b>.</li>
                <li>3. <b>Conectar um aparelho</b> e aponte a câmera para o QR ao lado.</li>
                <li className="pt-1 text-xs text-ink/55">O QR se renova sozinho e o selo fica verde assim que parear.</li>
              </ol>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
