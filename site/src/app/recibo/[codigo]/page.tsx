"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { dados } from "@/lib/dados";
import { brl, formatarTelefone } from "@/lib/datas";
import { ErroApi, type ReciboPublico } from "@/lib/tipos";

/** Recibo da OS entregue ou da venda: para imprimir (Ctrl+P) ou mandar o link pelo WhatsApp. */
export default function Recibo() {
  const { codigo } = useParams<{ codigo: string }>();
  const [r, setR] = useState<ReciboPublico | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    dados.recibo(codigo).then(setR).catch((e) => setErro(e instanceof ErroApi && e.status === 404 ? "Recibo não encontrado. Confira o link." : "Não deu para abrir agora. Tente de novo."));
  }, [codigo]);

  return (
    <div className="tema-loja min-h-svh bg-[#f4f6fb] px-4 py-6 print:bg-white print:p-0">
      <main className="mx-auto max-w-[560px]">
        {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">{erro}</p>}
        {!r && !erro && <p className="text-sm text-ink/60">Carregando…</p>}
        {r && (
          <article className="card grid gap-4 p-6 print:shadow-none print:ring-0">
            <header className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- logo local pequena */}
                <img src="/logo.jpg" alt="" className="h-10 w-auto rounded" />
                <div>
                  <p className="font-display text-lg leading-tight">{r.loja}</p>
                  {r.endereco && <p className="text-xs text-ink/60">{r.endereco}</p>}
                  {r.whatsappLoja && <p className="text-xs text-ink/60">WhatsApp {formatarTelefone(r.whatsappLoja)}</p>}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wide text-ink/60">Recibo</p>
                <p className="font-bold">{r.numero}</p>
                {r.data && <p className="text-xs text-ink/60">{new Date(r.data).toLocaleDateString("pt-BR")}</p>}
              </div>
            </header>

            <dl className="grid grid-cols-2 gap-2 text-sm">
              {r.cliente && <><dt className="text-ink/60">Cliente</dt><dd className="text-right font-bold">{r.cliente}</dd></>}
              {r.aparelho && <><dt className="text-ink/60">Aparelho</dt><dd className="text-right">{r.aparelho}</dd></>}
              <dt className="text-ink/60">Pagamento</dt><dd className="text-right">{r.formaPagamento}</dd>
              {r.garantiaDias != null && r.garantiaDias > 0 && <><dt className="text-ink/60">Garantia</dt><dd className="text-right">{r.garantiaDias} dias</dd></>}
            </dl>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink/60">
                  <th className="py-1 font-normal">Item</th>
                  <th className="py-1 text-right font-normal">Valor</th>
                </tr>
              </thead>
              <tbody>
                {r.itens.map((i, k) => (
                  <tr key={k} className="border-b border-line/60">
                    <td className="py-1.5">{i.quantidade > 1 ? `${i.quantidade}× ` : ""}{i.descricao}</td>
                    <td className="py-1.5 text-right tabular-nums">{brl(i.valor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-2 font-bold">Total</td>
                  <td className="pt-2 text-right text-lg font-bold tabular-nums">{brl(r.total)}</td>
                </tr>
              </tfoot>
            </table>
            <p className="text-center text-xs text-ink/50">Obrigado pela preferência!</p>
          </article>
        )}
        {r && (
          <button className="btn btn-blue mt-4 w-full print:hidden" onClick={() => window.print()}>Imprimir</button>
        )}
      </main>
    </div>
  );
}
