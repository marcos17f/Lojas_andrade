"use client";

import { ChevronDown, ChevronLeft, ChevronRight, LogOut, SlidersHorizontal } from "lucide-react";
import { useMemo } from "react";
import { dados } from "@/lib/dados";
import { MarcaMarcosLab } from "./MarcaMarcosLab";
import { ITENS, SECOES, SEMPRE_VISIVEIS, type ConfigItem, type EstadoUi } from "@/lib/menu";
import type { Papel, Usuario } from "@/lib/tipos";

type Props = {
  aba: string;
  papel: Papel;
  /** Abas que o perfil pode abrir. */
  liberadas: string[] | "todas";
  eu: Usuario;
  nomePapel: string;
  config: ConfigItem[];
  estado: EstadoUi;
  mudarEstado: (e: EstadoUi) => void;
  irPara: (aba: string) => void;
  sair: () => void;
  gaveta: boolean;
  fecharGaveta: () => void;
  /** Só para o dono: abre o "Personalizar menu". */
  personalizar?: () => void;
  demo?: { perfis: { login: string; rotulo: string }[]; trocar: (login: string) => void };
};

/** Barra lateral: logo, itens com ícone, seções que recolhem, modo só-ícones e gaveta no celular. */
export function Barra({ aba, papel, liberadas, eu, nomePapel, config, estado, mudarEstado, irPara, sair, gaveta, fecharGaveta, demo, personalizar }: Props) {
  const mini = !!estado.barraRecolhida && !gaveta;
  const fechadas = estado.secoesFechadas ?? {};

  // por seção: os itens que este usuário pode ver (módulo liberado, ou "em breve" para quem não é técnico), na ordem configurada
  const secoes = useMemo(() => {
    const cfg = new Map(config.map((c) => [c.chave, c]));
    return SECOES.map((s) => {
      const itens = ITENS.filter((i) => i.secao === s.id)
        .filter((i) => SEMPRE_VISIVEIS.includes(i.chave) || cfg.get(i.chave)?.ativo !== false)
        .filter((i) => (i.aba ? liberadas === "todas" || liberadas.includes(i.aba) : papel !== "TECNICO"))
        .sort((a, b) => (cfg.get(a.chave)?.ordem ?? 1e6) - (cfg.get(b.chave)?.ordem ?? 1e6));
      return { ...s, itens };
    }).filter((s) => s.itens.length > 0);
  }, [config, liberadas, papel]);

  function alternarSecao(id: string) {
    mudarEstado({ ...estado, secoesFechadas: { ...fechadas, [id]: !fechadas[id] } });
  }

  return (
    <aside
      aria-label="Barra lateral"
      className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[280px] max-w-[85vw] shrink-0 flex-col border-r border-line bg-white transition-all duration-200 md:sticky md:top-0 md:z-30 md:h-screen md:max-w-none md:translate-x-0 ${
        gaveta ? "translate-x-0 shadow-xl" : "-translate-x-full"
      } ${mini ? "md:w-[68px]" : "md:w-[272px]"}`}
    >
      <div className={`flex h-16 shrink-0 items-center ${mini ? "justify-center" : "justify-between px-4"}`}>
        {mini ? (
          <button onClick={() => mudarEstado({ ...estado, barraRecolhida: false })} title="Expandir menu" aria-label="Expandir menu" className="flex size-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50">
            <ChevronRight size={18} />
          </button>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {/* demonstração de venda: marca do produto no lugar da logo do cliente */}
            {dados.modoDemo ? <MarcaMarcosLab tamanho={34} /> : <img src="/logo.png" alt="Lojas Andrade" className="h-9 w-auto max-w-[150px] object-contain" />}
            <button
              onClick={() => (gaveta ? fecharGaveta() : mudarEstado({ ...estado, barraRecolhida: true }))}
              title="Recolher menu"
              aria-label="Recolher menu"
              className="flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50"
            >
              <ChevronLeft size={18} />
            </button>
          </>
        )}
      </div>

      <nav aria-label="Menu do painel" className="rolagem-fina min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {secoes.map((s) => {
          const aberta = s.titulo === null || !fechadas[s.id];
          return (
            <div key={s.id} className="mb-1">
              {s.titulo && !mini && (
                <button
                  onClick={() => alternarSecao(s.id)}
                  aria-expanded={aberta}
                  className="mt-3 flex min-h-8 w-full items-center justify-between rounded-md px-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400 hover:text-gray-600"
                >
                  {s.titulo}
                  <ChevronDown size={14} className={`transition-transform duration-200 ${aberta ? "" : "-rotate-90"}`} />
                </button>
              )}
              {s.titulo && mini && <div className="mx-3 my-2 border-t border-line" aria-hidden />}
              <div className={`grid transition-[grid-template-rows] duration-200 ${aberta || mini ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <ul inert={!aberta && !mini} className={`min-h-0 overflow-hidden ${aberta || mini ? "" : "invisible"}`}>
                  {s.itens.map((i) => {
                    const Icone = i.icone;
                    const ativo = !!i.aba && aba === i.aba;
                    const emBreve = !i.aba;
                    return (
                      <li key={i.chave}>
                        <button
                          onClick={() => {
                            if (i.aba) {
                              irPara(i.aba);
                              fecharGaveta();
                            }
                          }}
                          disabled={emBreve}
                          aria-current={ativo ? "page" : undefined}
                          title={mini ? i.nome + (emBreve ? " (em breve)" : "") : undefined}
                          className={`flex h-10 w-full items-center rounded-lg text-[14px] transition-colors ${mini ? "justify-center" : "gap-3 px-3 text-left"} ${
                            ativo ? "border-l-[3px] border-brand bg-sky font-semibold text-brand" : emBreve ? "cursor-not-allowed text-gray-400" : "text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          <Icone size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
                          {!mini && <span className="truncate">{i.nome}</span>}
                          {!mini && emBreve && <span className="ml-auto shrink-0 whitespace-nowrap rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-semibold text-gray-500">em breve</span>}
                          {!mini && i.submenu && !emBreve && <ChevronRight size={14} className="ml-auto text-gray-400" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          );
        })}
        {personalizar && (
          <button onClick={personalizar} title={mini ? "Personalizar menu" : undefined} aria-label={mini ? "Personalizar menu" : undefined}
            className={`mt-3 flex h-10 w-full items-center rounded-lg text-[13px] text-gray-500 hover:bg-gray-50 ${mini ? "justify-center" : "gap-3 px-3 text-left"}`}>
            <SlidersHorizontal size={17} strokeWidth={1.75} aria-hidden className="shrink-0" />
            {!mini && "Personalizar menu"}
          </button>
        )}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        {mini ? (
          <button onClick={sair} title="Sair" aria-label="Sair" className="mx-auto flex size-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50">
            <LogOut size={18} />
          </button>
        ) : (
          <div className="grid gap-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-gray-800">{eu.nome}</span>
                <span className="text-gray-500">{nomePapel}</span>
              </span>
              <button onClick={sair} className="flex items-center gap-1 rounded-lg px-2 py-1.5 font-semibold text-gray-500 hover:bg-gray-50">
                <LogOut size={14} aria-hidden /> Sair
              </button>
            </div>
            {demo && (
              <div className="grid gap-1 border-t border-line pt-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Testar perfil</span>
                <div className="grid grid-cols-3 gap-1">
                  {demo.perfis.map((p) => (
                    <button
                      key={p.login}
                      onClick={() => demo.trocar(p.login)}
                      aria-pressed={eu.login === p.login}
                      className={`rounded-lg px-1 py-1 text-[10px] font-semibold ${eu.login === p.login ? "bg-brand text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                    >
                      {p.rotulo}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
