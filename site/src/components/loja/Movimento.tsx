"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);
// a barra de endereço do celular some e volta ao rolar: sem isso cada vez recalcularia tudo e a página pularia
ScrollTrigger.config({ ignoreMobileResize: true });

/**
 * Todo o movimento ligado à rolagem da página inicial. Só transform/opacity (e currentTime do vídeo).
 * Tudo dentro de matchMedia: com "reduzir movimento" nada disso roda e a página fica estática e completa.
 */
export function Movimento({ children }: { children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = (s: string) => raiz.current!.querySelector<HTMLElement>(s);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // herói: as fotos sobem devagar enquanto a seção sai da tela
        gsap.to(".mx-hero-fotos", { yPercent: -8, ease: "none", scrollTrigger: { trigger: ".hero-loja", start: "top top", end: "bottom top", scrub: true } });
        // banner da assistência: a foto desliza um pouco mais devagar que a página
        gsap.fromTo(".mx-banner-foto", { yPercent: 6 }, { yPercent: -6, ease: "none", scrollTrigger: { trigger: ".mx-banner-foto", start: "top bottom", end: "bottom top", scrub: true } });
      });

      // desktop: cena fixa. A rolagem toca o vídeo (quadro a quadro) e troca as frases.
      mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
        const sec = q(".cena");
        const video = q(".cena-video") as HTMLVideoElement | null;
        if (!sec || !video) return;
        sec.classList.add("cena-ativa");
        video.removeAttribute("loop");
        video.preload = "auto";
        video.pause();

        const gatilho = { trigger: sec, start: "top top", end: "+=260%", scrub: 0.5, pin: ".cena-pino", anticipatePin: 1 } as const;
        // 4s de vídeo (todos os quadros são chave, então dá para arrastar sem engasgar)
        gsap.fromTo(video, { currentTime: 0 }, { currentTime: 3.9, ease: "none", scrollTrigger: gatilho });

        // frases: cada uma entra, segura e sai; a última fica
        const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: gatilho.start, end: gatilho.end, scrub: 0.5 } });
        tl.set(".cena-t1", { autoAlpha: 1 }, 0)
          .to(".cena-t1", { autoAlpha: 0, y: -40, duration: 0.3 }, 0.85)
          .fromTo(".cena-t2", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 1.0)
          .to(".cena-t2", { autoAlpha: 0, y: -40, duration: 0.3 }, 1.85)
          .fromTo(".cena-t3", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 2.0)
          .to({}, { duration: 0.6 }); // segura a última frase até o fim da cena

        return () => {
          sec.classList.remove("cena-ativa");
          video.setAttribute("loop", "");
        };
      });

      // celular: sem cena fixa; o vídeo roda em loop só enquanto está na tela
      mm.add("(max-width: 899px) and (prefers-reduced-motion: no-preference)", () => {
        const sec = q(".cena");
        const video = q(".cena-video") as HTMLVideoElement | null;
        if (!sec || !video) return;
        ScrollTrigger.create({
          trigger: sec,
          start: "top 80%",
          end: "bottom 20%",
          onToggle: (s) => (s.isActive ? video.play().catch(() => {}) : video.pause()),
        });
      });

      // fontes carregando e produtos chegando mudam a altura da página: recalcula as posições
      document.fonts?.ready.then(() => ScrollTrigger.refresh());
      const aoCarregar = () => ScrollTrigger.refresh();
      window.addEventListener("load", aoCarregar);

      // produtos e garantias entram depois de carregar dados e empurram o resto da página para baixo:
      // sem recalcular, a cena fixa prenderia no lugar errado
      const el = raiz.current!;
      let ultima = el.offsetHeight;
      let espera = 0;
      const ro = new ResizeObserver(() => {
        window.clearTimeout(espera);
        espera = window.setTimeout(() => {
          if (Math.abs(el.offsetHeight - ultima) <= 2) return;
          ScrollTrigger.refresh();
          ultima = el.offsetHeight;
        }, 150);
      });
      ro.observe(el);

      return () => {
        ro.disconnect();
        window.clearTimeout(espera);
        window.removeEventListener("load", aoCarregar);
        mm.revert();
      };
    },
    { scope: raiz },
  );

  return (
    <div ref={raiz} className="tema-loja">
      {children}
    </div>
  );
}
