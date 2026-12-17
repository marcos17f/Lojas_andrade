import { INSTAGRAM, LOJA_NOME, linkWhats } from "@/lib/loja";
import { Mascote } from "./Mascote";

/** Atraso de entrada (--i) por item: grupos entram em onda curta, não todos de uma vez. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

export function Heroi() {
  return (
    <section className="heroi sec-preta relative flex min-h-[100svh] items-center overflow-hidden pb-16 pt-28">
      <div className="wrap grid items-center gap-10 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p className="entra eyebrow" style={i(0)}>
            Assistência técnica · Celulares e eletrônicos
          </p>
          <h1 className="titulo-hero font-display mt-4">
            <span className="entra block" style={i(1)}>
              Seu celular
            </span>
            <span className="entra block" style={i(2)}>
              de volta,
            </span>
            <span className="entra realce block" style={i(3)}>
              com garantia.
            </span>
          </h1>
          <p className="entra mt-6 max-w-[46ch] text-lg text-white/75" style={i(4)}>
            Reparo, películas e acessórios. Todo serviço sai com garantia, e você consulta o prazo aqui no site.
          </p>
          <div className="entra mt-8 flex flex-wrap gap-3" style={i(5)}>
            <a className="btn btn-branco" href={linkWhats("Olá! Quero um orçamento.")} target="_blank" rel="noopener noreferrer">
              Orçamento no zap →
            </a>
            <a className="btn btn-contorno" href="#servicos">
              Ver serviços
            </a>
          </div>
        </div>
        <div className="mx-hero-mascote mx-auto w-[min(62vw,340px)]">
          <Mascote className="flutua w-full" />
        </div>
      </div>
    </section>
  );
}

export function FaixaSemEnrolacao() {
  return (
    <section className="sec-azul overflow-hidden py-14 sm:py-24" aria-label="Sem enrolação, só conserto">
      <p className="mx-faixa-a font-display titulo-g whitespace-nowrap text-center">Sem enrolação,</p>
      <p className="mx-faixa-b font-display titulo-g realce whitespace-nowrap text-center">só conserto.</p>
    </section>
  );
}

const CLARAS = [
  ["Orçamento sem compromisso", "Traga o aparelho ou mande uma foto pelo WhatsApp."],
  ["Garantia em todo serviço", "O prazo é combinado na entrega do aparelho."],
  ["Consulta online", "Veja se a garantia vale com o código do comprovante."],
] as const;

export function Claras() {
  return (
    <section className="sec-preta py-20 sm:py-28">
      <div className="wrap text-center">
        <h2 className="rv font-display titulo-g">
          Conserto <span className="realce">às claras</span>
        </h2>
        <ul className="mx-auto mt-10 grid max-w-[1000px] gap-4 text-left sm:grid-cols-3">
          {CLARAS.map(([t, d], n) => (
            <li key={t} className="rv rounded-[20px] bg-white p-5 text-[#06060a]" style={i(n)}>
              <span aria-hidden className="mb-4 grid size-9 place-items-center rounded-lg bg-[#06060a] text-white">
                ✓
              </span>
              <h3 className="font-display text-base leading-tight">{t}</h3>
              <p className="mt-2 text-[15px] leading-snug text-[#06060a]/70">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const MARCAS = ["Apple", "Samsung", "Motorola", "Xiaomi", "Redmi", "Poco", "LG"];

/** Faixa de marcas: o movimento (e a reação à velocidade da rolagem) vem do GSAP em Movimento.tsx. */
export function Marcas() {
  const lista = (oculta: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={oculta || undefined}>
      {MARCAS.map((m) => (
        <li key={m} className="flex items-center">
          <span className="font-display px-6 text-[clamp(26px,4vw,48px)]">{m}</span>
          <span aria-hidden className="size-3 rounded-full bg-[#ffb020]" />
        </li>
      ))}
    </ul>
  );
  return (
    <section className="sec-azul overflow-hidden py-10" aria-label="Marcas que consertamos">
      <p className="wrap mb-5 text-center text-sm font-semibold uppercase tracking-[0.18em] text-white/80">Todas as marcas, todos os modelos</p>
      <div className="faixa-marcas">
        <div className="faixa-trilho flex w-max">
          {lista(false)}
          {lista(true)}
        </div>
      </div>
    </section>
  );
}

const SERVICOS = [
  ["01", "Troca de tela", "Tela trincada, manchas ou falha no toque."],
  ["02", "Troca de bateria", "O celular descarrega rápido ou desliga sozinho."],
  ["03", "Conector de carga", "Não carrega, ou só carrega numa posição."],
  ["04", "Software", "Lentidão, travamentos, atualização e backup."],
  ["05", "Outros eletrônicos", "Caixinhas de som, relógios e mais."],
  ["06", "Orçamento sem compromisso", "Traga o aparelho ou mande uma foto pelo WhatsApp."],
] as const;

export function Servicos() {
  return (
    <section id="servicos" className="sec-preta scroll-mt-4 py-20 sm:py-28">
      <div className="wrap">
        <span className="rv eyebrow">Assistência técnica</span>
        <h2 className="rv font-display titulo-g mt-3 max-w-[14ch]" style={i(1)}>
          O que a gente <span className="realce">conserta</span>
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICOS.map(([n, t, d], k) => (
            <li key={n} className="rv card p-6" style={i(k % 3)}>
              <span className="font-display text-sm text-[color:var(--azul-claro)]">{n}</span>
              <h3 className="font-display mt-3 text-lg leading-tight">{t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-white/70">{d}</p>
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
    <section className="cena sec-preta relative" aria-label="Celulares novos">
      <div className="cena-pino flex min-h-[100svh] items-center overflow-hidden py-20">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="cena-texto">
            {BATIDAS.map(([e, a, b], n) => (
              <div key={e} className={`cena-t cena-t${n + 1}`}>
                <span className="eyebrow">{e}</span>
                <h2 className="font-display titulo-g mt-3">
                  {a} <span className="realce">{b}</span>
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
  ["Como peço um orçamento?", "Traga o aparelho na loja ou mande uma foto e a descrição do defeito pelo WhatsApp. O orçamento é sem compromisso."],
  ["Todo serviço tem garantia?", "Sim. O prazo é combinado na entrega do aparelho e fica registrado, para você consultar depois."],
  ["Como consulto minha garantia?", "Na página Consultar garantia, com o código do comprovante e os 4 últimos dígitos do seu telefone."],
  ["Vocês vendem película e acessórios?", "Sim: películas, capinhas, carregadores, caixinhas de som, relógios e celulares. Veja o catálogo e peça pelo WhatsApp."],
] as const;

export function Faq() {
  return (
    <section id="duvidas" className="sec-preta scroll-mt-4 py-20 sm:py-28">
      <div className="wrap max-w-[820px]">
        <h2 className="rv font-display titulo-g text-center">
          Ficou com <span className="realce">dúvida?</span>
        </h2>
        <div className="faq mt-10 grid gap-3">
          {FAQ.map(([p, r], k) => (
            <details key={p} className="rv" style={i(k)}>
              <summary>{p}</summary>
              <p className="resposta px-[22px] pb-5 leading-relaxed text-white/75">{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Fim() {
  return (
    <footer className="sec-azul relative overflow-hidden pt-16">
      <div className="wrap">
        <div className="grid gap-10 sm:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="logo-chip inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.jpg" alt={LOJA_NOME} width={210} height={150} className="h-20 w-auto" />
            </span>
            <p className="mt-2 max-w-[40ch] text-white/85">Assistência técnica de celulares e eletrônicos, películas e acessórios.</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-6 text-sm font-semibold">
            {[
              ["Serviços", "#servicos"],
              ["Produtos", "#produtos"],
              ["Garantia", "/consulta"],
              ["Dúvidas", "#duvidas"],
              ["WhatsApp", linkWhats()],
              ["Instagram", `https://instagram.com/${INSTAGRAM}`],
            ].map(([nome, href]) => (
              <li key={nome}>
                <a className="inline-flex min-h-11 items-center" href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  → {nome}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <ul className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            ["Sem compromisso", "orçamento pelo WhatsApp ou na loja", "bg-[#06060a] text-white"],
            ["Com garantia", "em todo serviço, por escrito", "bg-white text-[#06060a]"],
            ["Consulta online", "pelo código do comprovante", "bg-[#06060a] text-white"],
          ].map(([t, d, cls]) => (
            <li key={t} className={`rounded-[18px] p-5 ${cls}`}>
              <p className="font-display text-lg leading-tight">{t}</p>
              <p className="mt-1 text-sm opacity-70">{d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <span>© {new Date().getFullYear()} {LOJA_NOME}. Todos os direitos reservados.</span>
          <a href="/painel" className="inline-flex min-h-11 items-center opacity-70">
            Área da loja
          </a>
        </p>
      </div>
      <p aria-hidden className="nome-gigante mx-nome mt-8 text-center">
        andrade
      </p>
    </footer>
  );
}
