"use client";

import { linkWhats } from "@/lib/loja";
import DockNav, { type DockTab } from "./DockNav";

const tabs: DockTab[] = [
  { label: "Serviços", href: "/#servicos" },
  { label: "Produtos", href: "/#produtos" },
  { label: "Garantia", href: "/consulta" },
];

export function Cabecalho() {
  return (
    <DockNav
      brand={{ label: "Lojas Andrade", href: "/" }}
      tabs={tabs}
      cta={{ label: "WhatsApp", href: linkWhats("Olá! Vim pelo site da Lojas Andrade."), external: true }}
    />
  );
}
