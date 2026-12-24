"use client";

import { FileSpreadsheet, Upload, X } from "lucide-react";
import { useState } from "react";
import type { ResultadoImportacao } from "@/lib/tipos";
import { Aviso, msgErro } from "./ui";

const LOTE = 500;

/** Lê CSV do Excel ou do Google Planilhas: separador ; ou , (o que mais aparecer no cabeçalho), aspas e quebra de linha dentro de aspas. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const cab = t.slice(0, t.indexOf("\n") >= 0 ? t.indexOf("\n") : t.length);
  const sep = (cab.match(/;/g)?.length ?? 0) >= (cab.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      campo = "";
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type Coluna = { campo: string; rotulo: string; nomes: string[]; obrigatoria?: boolean };

/** Janela "Importar planilha": escolhe o CSV, mostra o que reconheceu e envia em lotes. */
export function ImportarPlanilha({ titulo, colunas, exemplo, enviar, fechar, concluido }: {
  titulo: string; colunas: Coluna[]; exemplo: string;
  enviar: (linhas: Record<string, string>[], inicio: number) => Promise<ResultadoImportacao>;
  fechar: () => void; concluido: () => void;
}) {
  const [arquivo, setArquivo] = useState("");
  const [linhas, setLinhas] = useState<Record<string, string>[] | null>(null);
  const [mapa, setMapa] = useState<Record<string, number>>({});
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState<string>("");
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);

  async function escolher(f: File | undefined) {
    if (!f) return;
    setErro("");
    setResultado(null);
    if (!/\.csv$/i.test(f.name)) return setErro("Use um arquivo .csv. No Excel: Arquivo › Salvar como › CSV (separado por ponto e vírgula).");
    if (f.size > 5 * 1024 * 1024) return setErro("Arquivo grande demais (máximo 5 MB).");
    const bruto = await f.text();
    // planilha salva no Excel antigo vem em Windows-1252: os acentos viram "�"
    const texto = bruto.includes("�") ? new TextDecoder("windows-1252").decode(await f.arrayBuffer()) : bruto;
    const tabela = lerCsv(texto);
    if (tabela.length < 2) return setErro("A planilha precisa do cabeçalho na 1ª linha e pelo menos uma linha de dados.");
    const cab = tabela[0].map(norm);
    const m: Record<string, number> = {};
    for (const c of colunas) {
      const i = cab.findIndex((h) => c.nomes.some((n) => h === norm(n)));
      if (i >= 0) m[c.campo] = i;
    }
    const faltando = colunas.filter((c) => c.obrigatoria && m[c.campo] == null);
    if (faltando.length) return setErro(`Não achei a coluna ${faltando.map((c) => `"${c.rotulo}"`).join(", ")} no cabeçalho.`);
    setArquivo(f.name);
    setMapa(m);
    setLinhas(tabela.slice(1).map((l) => Object.fromEntries(Object.entries(m).map(([campo, i]) => [campo, (l[i] ?? "").trim()]))));
  }

  async function importar() {
    if (!linhas) return;
    const total: ResultadoImportacao = { criados: 0, atualizados: 0, ignorados: 0, erros: [] };
    try {
      for (let i = 0; i < linhas.length; i += LOTE) {
        setEnviando(`Enviando ${Math.min(i + LOTE, linhas.length)} de ${linhas.length}…`);
        const r = await enviar(linhas.slice(i, i + LOTE), i + 2);
        total.criados += r.criados;
        total.atualizados += r.atualizados;
        total.ignorados += r.ignorados;
        total.erros.push(...r.erros);
      }
      setResultado(total);
      concluido();
    } catch (x) {
      setErro(msgErro(x));
      if (total.criados + total.atualizados) setResultado(total);
    } finally {
      setEnviando("");
    }
  }

  const reconhecidas = colunas.filter((c) => mapa[c.campo] != null);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-labelledby="titulo-importar">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 id="titulo-importar" className="flex items-center gap-2 text-lg font-semibold"><FileSpreadsheet size={18} className="text-brand" aria-hidden /> {titulo}</h2>
            <p className="text-sm text-gray-500">Planilha em CSV com cabeçalho na 1ª linha. No Excel: Arquivo › Salvar como › CSV.</p>
          </div>
          <button aria-label="Fechar" onClick={fechar} className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100"><X size={18} /></button>
        </header>
        <div className="grid gap-4 overflow-y-auto p-5">
          {!resultado && (
            <>
              <label className="grid cursor-pointer justify-items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center hover:bg-gray-50">
                <Upload size={22} className="text-brand" aria-hidden />
                <span className="text-sm font-semibold">{arquivo || "Escolher arquivo .csv"}</span>
                <span className="text-xs text-gray-500">Colunas reconhecidas: {colunas.map((c) => c.rotulo + (c.obrigatoria ? "*" : "")).join(", ")}</span>
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => escolher(e.target.files?.[0])} />
              </label>
              <details className="text-xs text-gray-500"><summary className="cursor-pointer font-semibold">Ver exemplo de cabeçalho</summary><pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 p-3">{exemplo}</pre></details>
            </>
          )}
          <Aviso texto={erro} />
          {linhas && !resultado && (
            <div className="grid gap-2 text-sm">
              <p><b>{linhas.length}</b> linha(s) prontas. Colunas encontradas: {reconhecidas.map((c) => c.rotulo).join(", ")}.</p>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-left text-gray-500"><tr>{reconhecidas.map((c) => <th key={c.campo} className="p-2 font-normal">{c.rotulo}</th>)}</tr></thead>
                  <tbody>{linhas.slice(0, 5).map((l, i) => <tr key={i} className="border-t border-line">{reconhecidas.map((c) => <td key={c.campo} className="max-w-40 truncate p-2">{l[c.campo]}</td>)}</tr>)}</tbody>
                </table>
              </div>
              {linhas.length > 5 && <p className="text-xs text-gray-500">Mostrando as 5 primeiras.</p>}
            </div>
          )}
          {resultado && (
            <div className="grid gap-2 text-sm">
              <p className="font-semibold text-emerald-700">Importação concluída.</p>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <li className="card p-3"><span className="block text-xs text-gray-500">Criados</span><b className="text-xl">{resultado.criados}</b></li>
                <li className="card p-3"><span className="block text-xs text-gray-500">Atualizados</span><b className="text-xl">{resultado.atualizados}</b></li>
                <li className="card p-3"><span className="block text-xs text-gray-500">Já existiam</span><b className="text-xl">{resultado.ignorados}</b></li>
                <li className="card p-3"><span className="block text-xs text-gray-500">Com erro</span><b className="text-xl">{resultado.erros.length}</b></li>
              </ul>
              {resultado.erros.length > 0 && (
                <ul className="max-h-40 overflow-y-auto rounded-xl border border-line p-2 text-xs">
                  {resultado.erros.map((e, i) => <li key={i}>Linha {e.linha}: {e.motivo}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-line p-4">
          <button className="btn btn-line" onClick={fechar}>{resultado ? "Fechar" : "Cancelar"}</button>
          {!resultado && <button className="btn btn-blue" onClick={importar} disabled={!linhas || !!enviando}>{enviando || `Importar ${linhas ? linhas.length : ""}`}</button>}
        </footer>
      </div>
    </div>
  );
}
