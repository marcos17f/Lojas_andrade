"use client";

import { useEffect } from "react";

/**
 * Liga a entrada ao rolar: tudo que tem a classe .rv ganha .on quando aparece na tela (uma vez só).
 * Também pega o que entra depois (seções que carregam dados), senão ficaria invisível para sempre.
 */
export function Revelar() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (itens) =>
        itens.forEach((i) => {
          if (!i.isIntersecting) return;
          i.target.classList.add("on");
          io.unobserve(i.target);
        }),
      { threshold: 0.15, rootMargin: "0px 0px -40px" },
    );
    const ligar = () =>
      document.querySelectorAll<HTMLElement>(".rv:not([data-rv])").forEach((el) => {
        el.dataset.rv = "1";
        io.observe(el);
      });
    ligar();
    const mo = new MutationObserver(ligar);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return null;
}
