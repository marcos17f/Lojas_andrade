"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Mascote } from "./Mascote";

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
        // herói: o mascote sobe devagar e o texto "se afasta" enquanto a seção sai da tela
        gsap.to(".mx-hero-mascote", { yPercent: -14, rotate: 4, ease: "none", scrollTrigger: { trigger: ".heroi", start: "top top", end: "bottom top", scrub: true } });
        gsap.to(".heroi .wrap > div:first-child", { opacity: 0.15, scale: 0.94, transformOrigin: "left center", ease: "none", scrollTrigger: { trigger: ".heroi", start: "top top", end: "bottom top", scrub: true } });

        // faixa "sem enrolação": uma linha vai para cada lado conforme a rolagem
        gsap.fromTo(".mx-faixa-a", { xPercent: -12 }, { xPercent: 12, ease: "none", scrollTrigger: { trigger: ".mx-faixa-a", start: "top bottom", end: "bottom top", scrub: true } });
        gsap.fromTo(".mx-faixa-b", { xPercent: 12 }, { xPercent: -12, ease: "none", scrollTrigger: { trigger: ".mx-faixa-b", start: "top bottom", end: "bottom top", scrub: true } });

        // faixa de marcas: roda sozinha e acelera com a velocidade da rolagem, depois volta ao ritmo normal
        const trilho = q(".faixa-trilho");
        if (trilho) {
          const t = gsap.to(trilho, { xPercent: -50, ease: "none", duration: 32, repeat: -1 });
          ScrollTrigger.create({
            start: 0,
            end: "max",
            onUpdate: (s) => {
              const v = Math.min(Math.abs(s.getVelocity()) / 300, 6);
              if (v < 0.5) return;
              t.timeScale(1 + v);
              gsap.to(t, { timeScale: 1, duration: 0.9, overwrite: true });
            },
          });
        }

        // nome gigante sobe do pé da página
        gsap.fromTo(".mx-nome", { yPercent: 38 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".mx-nome", start: "top bottom", end: "bottom bottom", scrub: true } });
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

      // mascotinha que desce pela borda conforme você avança na página (só desktop)
      mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(".mx-mini", { y: 90 }, { y: () => window.innerHeight - 130, ease: "none", scrollTrigger: { trigger: raiz.current, start: "top top", end: "bottom bottom", scrub: 0.4, invalidateOnRefresh: true } });
      });

      // fontes carregando mudam a altura das seções: recalcula as posições uma vez
      document.fonts?.ready.then(() => ScrollTrigger.refresh());

      return () => mm.revert();
    },
    { scope: raiz },
  );

  return (
    <div ref={raiz} className="tema-azul">
      {children}
      <div className="mx-mini" aria-hidden>
        <Mascote acenando={false} />
      </div>
    </div>
  );
}
