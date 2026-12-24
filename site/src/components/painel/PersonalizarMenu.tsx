"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { dados as api } from "@/lib/dados";
import { ITENS, MODELOS_MENU, SECOES, SEMPRE_VISIVEIS, type ConfigItem } from "@/lib/menu";
import { Aviso, msgErro } from "./ui";

/** Itens que o dono pode tirar do menu (os de sempre visíveis ficam fora da lista). */
const OPCIONAIS = ITENS.filter((i) => !SEMPRE_VISIVEIS.includes(i.chave));

/** "Menu da equipe": completo ou só os módulos que a loja usa. Esconder não apaga dados nem muda permissões. */
export function PersonalizarMenu({ config, fechar, salvo }: { config: ConfigItem[]; fechar: () => void; salvo: (c: ConfigItem[]) => void }) {
  const cfg = new Map(config.map((c) => [c.chave, c]));
  const inicial = new Set(OPCIONAIS.filter((i) => cfg.get(i.chave)?.ativo !== false).map((i) => i.chave));
  const [modo, setModo] = useState<"completo" | "personalizado">(inicial.size === OPCIONAIS.length ? "completo" : "personalizado");
  const [marcados, setMarcados] = useState<Set<string>>(inicial);
  const [modelo, setModelo] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  function alternar(chave: string) {
    const n = new Set(marcados);
    if (n.has(chave)) n.delete(chave);
    else n.add(chave);
    setMarcados(n);
    setModelo(null);
  }

  async function salvar() {
    if (salvando) return;
    setErro("");
    setSalvando(true);
    try {
      const itens = OPCIONAIS.map((i) => ({ chave: i.chave, ativo: modo === "completo" || marcados.has(i.chave), ordem: cfg.get(i.chave)?.ordem ?? null }));
      salvo(await api.salvarMenu(itens));
      fechar();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const opcao = (id: typeof modo, titulo: string, texto: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${modo === id ? "border-brand bg-sky" : "border-line hover:bg-gray-50"}`}>
      <input type="radio" name="modo-menu" className="mt-1" checked={modo === id} onChange={() => setModo(id)} />
      <span><span className="block text-sm font-semibold">{titulo}</span><span className="text-xs text-gray-500">{texto}</span></span>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-labelledby="titulo-menu-equipe" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 id="titulo-menu-equipe" className="text-lg font-semibold">Menu da equipe</h2>
            <p className="text-sm text-gray-500">Mostre tudo ou só o que a loja usa. Esconder um módulo não apaga dados nem muda permissões.</p>
          </div>
          <button aria-label="Fechar" onClick={fechar} className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100"><X size={18} /></button>
        </header>

        <div className="grid gap-5 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {opcao("completo", "Completo", "Todos os módulos no menu.")}
            {opcao("personalizado", "Personalizado", "Escolha só os módulos que a loja usa.")}
          </div>

          {modo === "personalizado" && (
            <>
              <div className="grid gap-2">
                <p className="text-sm font-semibold">Começar por um exemplo <span className="font-normal text-gray-500">(opcional)</span></p>
                <div className="flex flex-wrap gap-2">
                  {MODELOS_MENU.map((m) => (
                    <button key={m.nome} type="button" aria-pressed={modelo === m.nome}
                      onClick={() => { setMarcados(new Set(m.chaves)); setModelo(m.nome); }}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${modelo === m.nome ? "border-brand bg-sky text-brand" : "border-line text-gray-600 hover:bg-gray-50"}`}>
                      {m.nome}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500">O exemplo só marca os módulos abaixo. Ajuste à vontade.</p>
              </div>

              <div className="grid gap-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Módulos no menu</p>
                  <span className="text-xs text-gray-500">{marcados.size} de {OPCIONAIS.length}</span>
                </div>
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  {SECOES.map((s) => {
                    const itens = OPCIONAIS.filter((i) => i.secao === s.id);
                    if (!itens.length) return null;
                    return (
                      <fieldset key={s.id} className="grid content-start gap-1">
                        <legend className="mb-1 text-xs font-semibold text-gray-500">{s.titulo ?? "Principal"}</legend>
                        {itens.map((i) => (
                          <label key={i.chave} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm hover:bg-gray-50">
                            <input type="checkbox" className="size-4 accent-blue-600" checked={marcados.has(i.chave)} onChange={() => alternar(i.chave)} />
                            {i.nome}
                          </label>
                        ))}
                      </fieldset>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <p className="text-xs text-gray-500">Dashboard, Suporte, Integrações e Configurações aparecem sempre. Para mudar depois, use &ldquo;Personalizar menu&rdquo; no fim do menu lateral.</p>
          <Aviso texto={erro} />
        </div>

        <footer className="flex justify-end gap-2 border-t border-line p-4">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button type="button" className="btn btn-blue" onClick={salvar} disabled={salvando || (modo === "personalizado" && marcados.size === 0)}>
            {salvando ? "Salvando…" : "Salvar menu"}
          </button>
        </footer>
      </div>
    </div>
  );
}
