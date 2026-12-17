"use client";

import { useEffect, useState } from "react";
import { INSTAGRAM, linkWhats } from "@/lib/loja";

const LINKS = [
  ["Serviços", "#servicos"],
  ["Bancada", "#bancada"],
  ["Produtos", "#produtos"],
  ["Garantia", "#garantia"],
  ["Dúvidas", "#duvidas"],
] as const;

/** Barra fixa: nome, faixa "chama no zap" pendurada e menu em tela cheia. */
export function Topo() {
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

  return (
    <>
      <header className="topo pt-[max(16px,env(safe-area-inset-top))]">
        <a href="/" className="logo-chip" aria-label="Lojas Andrade, início">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt="" width={210} height={150} className="h-11 w-auto" />
        </a>
        <a className="fita" href={linkWhats("Olá! Vim pelo site da Lojas Andrade.")} target="_blank" rel="noopener noreferrer">
          Chama
          <br />
          no zap
        </a>
        <button className="hamb" aria-label={aberto ? "Fechar menu" : "Abrir menu"} aria-expanded={aberto} aria-controls="menu-topo" onClick={() => setAberto(!aberto)}>
          {aberto ? "✕" : "☰"}
        </button>
      </header>
      <nav id="menu-topo" aria-label="Menu" className={`menu-topo ${aberto ? "on" : ""}`} inert={!aberto}>
        {LINKS.map(([nome, href]) => (
          <a key={href} href={href} onClick={() => setAberto(false)}>
            {nome}
          </a>
        ))}
        <a href="/consulta" onClick={() => setAberto(false)}>
          Consultar garantia
        </a>
        <a href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer" className="realce">
          Instagram
        </a>
      </nav>
    </>
  );
}
