"use client";

import { useEffect, useState } from "react";
import { linkWhats } from "@/lib/loja";

const LINKS = [
  ["Início", "/"],
  ["Categorias", "#categorias"],
  ["Produtos", "#produtos"],
  ["Assistência", "#assistencia"],
  ["Garantia", "#garantia"],
  ["Dúvidas", "#duvidas"],
] as const;

/** Barra de aviso + cabeçalho branco fixo; no celular os links viram um menu em tela cheia. */
export function Cabecalho() {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("keydown", fechar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", fechar);
      document.body.style.overflow = "";
    };
  }, [aberto]);

  const zap = linkWhats("Olá! Vim pelo site da Lojas Andrade.");

  return (
    <>
      <div className="aviso-topo">Peça pelo WhatsApp e fale direto com a loja · Assistência técnica com garantia</div>
      <header className="cab">
        <div className="wrap flex items-center justify-between gap-4 py-2">
          <a href="/" className="logo-chip" aria-label="Lojas Andrade, início">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt="" width={210} height={150} className="h-11 w-auto" />
          </a>
          <nav aria-label="Principal" className="hidden items-center gap-7 lg:flex">
            {LINKS.map(([nome, href]) => (
              <a key={href} href={href}>
                {nome}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <a className="btn btn-vermelho !min-h-11 !px-5 !text-sm" href={zap} target="_blank" rel="noopener noreferrer">
              Comprar agora
            </a>
            <button className="hamb lg:!hidden" aria-label={aberto ? "Fechar menu" : "Abrir menu"} aria-expanded={aberto} aria-controls="menu-loja" onClick={() => setAberto(!aberto)}>
              {aberto ? "✕" : "☰"}
            </button>
          </div>
        </div>
      </header>
      <nav id="menu-loja" aria-label="Menu" className={`menu-loja ${aberto ? "on" : ""}`} inert={!aberto}>
        {LINKS.map(([nome, href]) => (
          <a key={href} href={href} onClick={() => setAberto(false)}>
            {nome}
          </a>
        ))}
        <a href="/consulta" onClick={() => setAberto(false)} className="realce-l">
          Consultar garantia
        </a>
      </nav>
    </>
  );
}
