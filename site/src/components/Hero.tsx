"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { linkWhats } from "@/lib/loja";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const etapas = [
  { n: "01", t: "Tela" },
  { n: "02", t: "Placa" },
  { n: "03", t: "Bateria" },
  { n: "04", t: "Tampa" },
];

/** Hero de rolagem: o celular se desmonta em camadas, cada uma é uma parte do conserto, e volta inteiro com selo de garantia. */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(".phone", { rotationX: 58, rotationZ: -32 });
        gsap.set(".ly-back", { z: 0 });
        gsap.set(".ly-battery", { z: 8 });
        gsap.set(".ly-board", { z: 16 });
        gsap.set(".ly-screen", { z: 24 });
        gsap.set(".legend li", { autoAlpha: 0, y: 14 });
        gsap.set(".selo", { autoAlpha: 0, scale: 0.6 });

        gsap.fromTo(".h-line", { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1, ease: "power4.out", stagger: 0.12, delay: 0.15 });
        gsap.fromTo(".h-in", { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.1, delay: 0.6 });
        gsap.fromTo(".scene", { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 1.2, ease: "power3.out", delay: 0.2 });

        // o espaçamento das camadas acompanha a altura da cena, para a tela nunca passar do topo nem cobrir o texto
        const cena = root.current!.querySelector<HTMLElement>(".scene")!.clientHeight;
        const gap = Math.min(120, Math.max(36, cena * 0.15));
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: { trigger: root.current, start: "top top", end: "+=150%", pin: true, scrub: 0.6, anticipatePin: 1 },
        });
        // abre o celular em camadas
        tl.to(".ly-battery", { z: gap, duration: 1.2 }, 0)
          .to(".ly-board", { z: gap * 2, duration: 1.2 }, 0)
          .to(".ly-screen", { z: gap * 3, duration: 1.2 }, 0)
          .to(".phone", { y: cena * 0.1, rotationZ: -22, duration: 2 }, 0)
          .to(".legend li", { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.18, ease: "power2.out" }, 0.5)
          // fecha de novo e carimba a garantia
          .to([".ly-battery", ".ly-board", ".ly-screen"], { z: (i) => 8 * (i + 1), duration: 1.1 }, 2.3)
          .to(".phone", { y: 0, rotationZ: -32, duration: 1.1 }, 2.3)
          .to(".legend li", { autoAlpha: 0, y: 14, duration: 0.4, stagger: 0.05 }, 2.2)
          .to(".selo", { autoAlpha: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" }, 3.2)
          .to({}, { duration: 0.4 });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="hero" aria-label="Assistência técnica com garantia">
      <div className="hero-grid wrap">
        <div className="relative z-10 pt-6 md:pt-0">
          <span className="h-in eyebrow !text-[#8fb8ff] motion-safe:invisible">Assistência técnica · Celulares e eletrônicos</span>
          <h1 className="mt-4 font-display text-[clamp(36px,6.4vw,86px)] font-extrabold leading-[0.98] tracking-[-0.035em]">
            <span className="block overflow-hidden pb-[0.08em]">
              <span className="h-line block motion-safe:invisible">Seu celular de volta,</span>
            </span>
            <span className="block overflow-hidden pb-[0.08em]">
              <span className="h-line block text-amber motion-safe:invisible">com garantia.</span>
            </span>
          </h1>
          <p className="h-in mt-5 max-w-[46ch] text-[15px] leading-relaxed text-[#c9dafc] sm:text-base motion-safe:invisible">
            Reparo, películas e acessórios. Todo serviço sai com prazo de garantia, e a gente avisa você quando ela estiver perto de vencer.
          </p>
          <div className="h-in mt-7 flex flex-wrap gap-3 motion-safe:invisible">
            <a className="btn btn-amber" href={linkWhats("Olá! Quero um orçamento.")} target="_blank" rel="noopener noreferrer">
              Pedir orçamento no WhatsApp
            </a>
            <a className="btn btn-line" href="/consulta">
              Consultar minha garantia
            </a>
          </div>
        </div>

        <div className="scene" aria-hidden="true">
          <div className="phone">
            <div className="ly ly-back" />
            <div className="ly ly-battery" />
            <div className="ly ly-board" />
            <div className="ly ly-screen" />
          </div>
          <div className="selo">
            Garantia
            <br />
            em tudo
          </div>
          <ul className="legend">
            {etapas.map((e) => (
              <li key={e.n}>
                <b>{e.n}</b>
                {e.t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
