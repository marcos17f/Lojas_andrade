"use client";

import { CheckCircle2, Circle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";

type Passo = { id: string; nome: string; texto: string; aba: string; acao: string; feito: boolean };

/** Os passos para deixar o painel pronto, cada um conferido com os dados reais (marca sozinho quando é feito). */
export async function montarPassos(): Promise<Passo[]> {
  const [whats, produtos, unidades, equipe, loja, propostas, quadro] = await Promise.all([
    api.whatsappStatus().catch(() => null), api.produtos().catch(() => []), api.unidades().catch(() => []), api.equipe().catch(() => []),
    api.loja().catch(() => null), api.propostas().catch(() => []), api.quadro().catch(() => null),
  ]);
  return [
    { id: "whats", nome: "Conectar o WhatsApp", texto: "Leia o QR code com o celular da loja para a IA atender os clientes.", aba: "whatsapp", acao: "Conectar", feito: whats?.estado === "open" },
    { id: "empresa", nome: "Completar os dados da empresa", texto: "Nome, WhatsApp e endereço saem no recibo, na OS e nas respostas da IA.", aba: "config", acao: "Completar", feito: !!(loja?.endereco && loja?.whatsapp) },
    { id: "lojas", nome: "Cadastrar lojas e horários", texto: "A IA responde o horário e marca visitas com base nisso.", aba: "cadastros", acao: "Cadastrar", feito: unidades.some((u) => u.ativa) },
    { id: "produtos", nome: "Cadastrar produtos e serviços", texto: "Monte o catálogo usado na venda, no orçamento e no site.", aba: "produtos", acao: "Cadastrar", feito: produtos.length > 0 },
    { id: "custo", nome: "Informar o custo dos produtos", texto: "Com o custo, o Financeiro mostra o lucro bruto das vendas.", aba: "produtos", acao: "Informar", feito: produtos.some((p) => (p.custo ?? 0) > 0) },
    { id: "equipe", nome: "Cadastrar a equipe", texto: "Crie o acesso de cada pessoa da loja, cada uma com o seu login.", aba: "equipe", acao: "Cadastrar pessoa", feito: equipe.length > 0 },
    { id: "proposta", nome: "Enviar a primeira proposta", texto: "Monte um orçamento de venda e mande o link para o cliente aceitar.", aba: "propostas", acao: "Criar proposta", feito: propostas.length > 0 },
    { id: "funil", nome: "Revisar o funil do CRM", texto: "Confira se as etapas do funil batem com o jeito que a loja vende.", aba: "atendimentos", acao: "Abrir funil", feito: (quadro?.colunas.length ?? 0) > 0 && (quadro?.colunas.some((c) => c.cards.length > 0) ?? false) },
  ];
}

export function PrimeirosPassos({ fechar, irPara }: { fechar: () => void; irPara: (aba: string) => void }) {
  const [passos, setPassos] = useState<Passo[] | null>(null);
  useEffect(() => {
    montarPassos().then(setPassos).catch(() => setPassos([]));
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [fechar]);
  const feitos = passos?.filter((p) => p.feito).length ?? 0;
  const total = passos?.length ?? 0;
  const pct = total ? Math.round((feitos / total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label="Primeiros passos">
      <div className="card grid max-h-[90vh] w-full max-w-lg grid-rows-[auto_1fr_auto] overflow-hidden">
        <div className="flex items-start justify-between gap-2 border-b border-line p-5">
          <div><h2 className="text-lg font-semibold">Primeiros passos</h2><p className="text-xs text-gray-500">Deixe o painel pronto para a loja. Cada passo se marca sozinho quando é feito.</p></div>
          <button aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <div className="grid content-start gap-3 overflow-y-auto p-5">
          {passos === null ? <p className="text-sm text-gray-500">Conferindo…</p> : (
            <>
              <div className="grid gap-1">
                <p className="flex justify-between text-xs text-gray-500"><span>{feitos} de {total} concluídos</span><span>{pct}%</span></p>
                <div className="h-2 rounded-full bg-gray-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} /></div>
              </div>
              <ul className="grid">
                {passos.map((p) => (
                  <li key={p.id} className="flex items-start gap-3 border-t border-line py-3 first:border-0">
                    {p.feito ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" aria-label="feito" /> : <Circle size={20} className="mt-0.5 shrink-0 text-gray-300" aria-label="pendente" />}
                    <span className="grid flex-1 gap-0.5">
                      <span className={`text-sm font-semibold ${p.feito ? "text-gray-400 line-through" : ""}`}>{p.nome}</span>
                      <span className="text-xs text-gray-500">{p.texto}</span>
                    </span>
                    {!p.feito && <button className="btn btn-line !min-h-8 !px-3 !text-xs shrink-0" onClick={() => { fechar(); irPara(p.aba); }}>{p.acao}</button>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="flex justify-end border-t border-line p-4"><button className="btn btn-blue" onClick={fechar}>Continuar depois</button></div>
      </div>
    </div>
  );
}
