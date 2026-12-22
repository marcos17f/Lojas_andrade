import { INSTAGRAM, LOJA_NOME, linkWhats } from "@/lib/loja";

/** Atraso de entrada (--i) por item: grupos entram em onda curta, não todos de uma vez. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

export function Heroi() {
  return (
    <section className="hero-loja bloco-escuro">
      <div className="wrap grid items-center gap-10 py-12 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div>
          <p className="entra text-sm font-semibold uppercase tracking-[0.16em] text-[#6ea0ff]" style={i(0)}>
            Celulares e acessórios
          </p>
          <h1 className="entra font-display mt-4 text-[clamp(32px,5.2vw,64px)] leading-[1.05]" style={i(1)}>
            Tudo para o seu celular, <span className="realce-l">com garantia de verdade.</span>
          </h1>
          <p className="entra mt-5 max-w-[50ch] text-lg text-white/75" style={i(2)}>
            Películas, capinhas, carregadores, caixinhas de som, relógios e celulares novos. E assistência técnica com garantia por escrito.
          </p>
          <div className="entra mt-8 flex flex-wrap gap-3" style={i(3)}>
            <a className="btn btn-vermelho" href="#produtos">
              Ver produtos →
            </a>
            <a className="btn btn-contorno-l" href={linkWhats("Olá! Vim pelo site da Lojas Andrade.")} target="_blank" rel="noopener noreferrer">
              Falar no WhatsApp
            </a>
          </div>
          <ul className="entra mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-white/80" style={i(4)}>
            {["Garantia por escrito", "Pedido pelo WhatsApp", "Assistência na loja"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span aria-hidden className="grid size-5 place-items-center rounded-full bg-[var(--destaque)] text-[11px] text-white">
                  ✓
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-fotos mx-hero-fotos" aria-hidden>
          <div className="foto-card flutua" style={{ inset: "4% 18% 6% 18%" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/fotos/iphone-13.jpg" alt="" />
          </div>
          <div className="foto-card" style={{ left: 0, top: "12%", width: "34%", height: "40%", rotate: "-6deg" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/fotos/samsung.jpg" alt="" />
          </div>
          <div className="foto-card" style={{ right: 0, bottom: "8%", width: "36%", height: "42%", rotate: "5deg" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/fotos/cabos.jpg" alt="" />
          </div>
        </div>
      </div>
    </section>
  );
}

const ICONES: Record<string, string> = {
  garantia: "M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6l8-3zM9 12l2 2 4-4",
  zap: "M4 5h16v10H9l-5 4V5z",
  ferramenta: "M14 6a4 4 0 105 5l-9 9-3-3 9-9a4 4 0 00-2-2z",
  busca: "M11 4a7 7 0 100 14 7 7 0 000-14zm9 16l-4-4",
};
const CONFIANCA = [
  ["garantia", "Garantia", "Prazo por categoria, por escrito"],
  ["zap", "Pedido pelo WhatsApp", "Resposta direta da loja"],
  ["ferramenta", "Assistência técnica", "Reparo com garantia"],
  ["busca", "Consulta online", "Pelo código do comprovante"],
] as const;

export function Confianca() {
  return (
    <section className="border-t border-white/10 bg-[#0a1630] text-white" aria-label="Por que comprar aqui">
      <ul className="confianca wrap grid gap-x-6 gap-y-4 py-5 sm:grid-cols-2 lg:grid-cols-4">
        {CONFIANCA.map(([ic, t, d]) => (
          <li key={t}>
            <svg aria-hidden viewBox="0 0 24 24" className="size-8 shrink-0 text-[#6ea0ff]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONES[ic]} />
            </svg>
            <span>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-xs text-white/60">{d}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BannerAssistencia() {
  return (
    <section className="pb-14 sm:pb-20" aria-label="Assistência técnica">
      <div className="wrap">
        <div className="rv bloco-escuro relative grid items-center gap-6 overflow-hidden rounded-3xl p-6 sm:p-10 md:grid-cols-[1.2fr_1fr]" style={{ background: "radial-gradient(60% 120% at 85% 50%, rgba(30,79,162,.6), transparent 65%), #0a1630" }}>
          <div>
            <span className="inline-block rounded-full bg-[var(--destaque)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Assistência técnica</span>
            <h2 className="font-display mt-4 text-[clamp(26px,3.6vw,44px)] leading-[1.08]">
              Seu celular de volta, <span className="realce-l">com garantia.</span>
            </h2>
            <p className="mt-3 max-w-[44ch] text-white/75">Troca de tela, bateria, conector de carga e mais. Traga o aparelho ou mande uma foto pelo WhatsApp.</p>
            <a className="btn btn-vermelho mt-6" href={linkWhats("Olá! Quero um orçamento.")} target="_blank" rel="noopener noreferrer">
              Pedir orçamento →
            </a>
          </div>
          <div className="mx-banner-foto mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-white/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/fotos/troca-de-vidro.jpg" alt="Troca de vidro realizada na assistência" loading="lazy" className="aspect-[4/5] w-full object-cover" />
          </div>
        </div>
      </div>
    </section>
  );
}

const SERVICOS = [
  ["Troca de tela", "Tela trincada, manchas ou falha no toque."],
  ["Troca de bateria", "O celular descarrega rápido ou desliga sozinho."],
  ["Conector de carga", "Não carrega, ou só carrega numa posição."],
  ["Software", "Lentidão, travamentos, atualização e backup."],
  ["Outros eletrônicos", "Caixinhas de som, relógios e mais."],
  ["Orçamento sem compromisso", "Traga o aparelho ou mande uma foto pelo WhatsApp."],
] as const;

export function Servicos() {
  return (
    <section id="assistencia" className="scroll-mt-20 pb-16 sm:pb-24">
      <div className="wrap">
        <span className="rv eyebrow">Assistência técnica</span>
        <h2 className="rv font-display titulo-l mt-2" style={i(1)}>
          O que a gente <span className="realce-l">conserta</span>
        </h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICOS.map(([t, d], k) => (
            <li key={t} className="rv cat-card p-5" style={i(k % 3)}>
              <span className="font-display text-sm text-brand">{String(k + 1).padStart(2, "0")}</span>
              <h3 className="mt-2 text-lg font-semibold">{t}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-[#6b7280]">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const BATIDAS = [
  ["Lançamentos", "Celulares novos,", "lacrados."],
  ["Das marcas", "que você", "procura."],
  ["Nota e garantia", "Tudo", "por escrito."],
] as const;

/**
 * Cena fixa estilo Apple: no desktop a rolagem "toca" o vídeo e troca as frases (GSAP, em Movimento.tsx).
 * No celular o vídeo roda em loop só enquanto aparece; com "reduzir movimento" fica o pôster e as frases em lista.
 */
export function CenaCelular() {
  return (
    <section className="cena bloco-escuro relative" aria-label="Celulares novos">
      <div className="cena-pino flex min-h-[100svh] items-center overflow-hidden py-20">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="cena-texto">
            {BATIDAS.map(([e, a, b], n) => (
              <div key={e} className={`cena-t cena-t${n + 1}`}>
                <span className="eyebrow">{e}</span>
                <h2 className="font-display titulo-l mt-3">
                  {a} <span className="realce-l">{b}</span>
                </h2>
              </div>
            ))}
          </div>
          <div className="cena-caixa mx-auto">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video className="cena-video size-full object-cover" src="/media/videos/cena.mp4" poster="/media/videos/cena.jpg" muted loop playsInline preload="metadata" aria-label="Celular novo na caixa, na parede com a logo da loja" />
          </div>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  ["Como peço um produto?", "Escolha o produto, toque em Pedir no zap e a mensagem já sai pronta no WhatsApp da loja."],
  ["Como peço um orçamento de conserto?", "Traga o aparelho na loja ou mande uma foto e a descrição do defeito pelo WhatsApp. O orçamento é sem compromisso."],
  ["Todo serviço tem garantia?", "Sim. O prazo é combinado na entrega do aparelho e fica registrado, para você consultar depois."],
  ["Como consulto minha garantia?", "Na página Consultar garantia, com o código do comprovante e os 4 últimos dígitos do seu telefone."],
] as const;

export function Faq() {
  return (
    <section id="duvidas" className="scroll-mt-20 py-16 sm:py-24">
      <div className="wrap max-w-[820px]">
        <h2 className="rv font-display titulo-l text-center">
          Ficou com <span className="realce-l">dúvida?</span>
        </h2>
        <div className="faq mt-8 grid gap-3">
          {FAQ.map(([p, r], k) => (
            <details key={p} className="rv" style={i(k)}>
              <summary>{p}</summary>
              <p className="resposta px-5 pb-5 leading-relaxed text-[#4b5563]">{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

const COLUNAS: { titulo: string; links: [string, string?][] }[] = [
  {
    titulo: "A loja",
    links: [
      ["Início", "/"],
      ["Categorias", "/#categorias"],
      ["Produtos", "/#produtos"],
      ["Assistência técnica", "/#assistencia"],
    ],
  },
  {
    titulo: "Contato",
    links: [
      ["WhatsApp", linkWhats()],
      ["Pedir orçamento", linkWhats("Olá! Quero um orçamento.")],
    ],
  },
  {
    titulo: "Suporte",
    links: [
      ["Consultar garantia", "/consulta"],
      ["Dúvidas frequentes", "/#duvidas"],
      ["Acionar garantia", linkWhats("Olá! Preciso acionar a garantia.")],
    ],
  },
  // formas de pagamento que a loja aceita no balcão (mesmas do sistema); não são links
  { titulo: "Pagamento", links: [["Pix"], ["Dinheiro"], ["Cartão de débito"], ["Cartão de crédito"]] },
  {
    titulo: "Redes sociais",
    links: [
      ["Instagram", `https://instagram.com/${INSTAGRAM}`],
      ["WhatsApp", linkWhats()],
    ],
  },
];

/** Rodapé no padrão dos outros sites da loja: colunas de links e uma barra com copyright. */
export function Rodape() {
  return (
    <footer className="bloco-escuro border-t border-white/10 px-5 pb-6 pt-12 sm:px-10">
      <div className="mx-auto max-w-[1160px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-branca.png" alt={LOJA_NOME} width={1200} height={876} className="mb-8 h-16 w-auto" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 pb-8 md:grid-cols-3 lg:grid-cols-5">
          {COLUNAS.map((c) => (
            <div key={c.titulo}>
              <p className="mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.5px] text-white">{c.titulo}</p>
              <ul className="grid gap-2.5 text-[13px]">
                {c.links.map(([nome, href]) => (
                  <li key={nome}>
                    {href ? (
                      <a className="inline-flex min-h-8 items-center text-white/65 transition-colors hover:text-white" href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {nome}
                      </a>
                    ) : (
                      <span className="inline-flex min-h-8 items-center text-white/65">{nome}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-white/55">
          <span>
            © {new Date().getFullYear()} {LOJA_NOME}. Todos os direitos reservados.
          </span>
          <span>Assistência técnica com garantia · Pedido pelo WhatsApp</span>
          <span>Desenvolvido por <b className="font-semibold text-white/80">MarcosLab</b></span>
          <a href="/painel" className="inline-flex min-h-10 items-center opacity-70">
            Área da loja
          </a>
        </div>
      </div>
    </footer>
  );
}
