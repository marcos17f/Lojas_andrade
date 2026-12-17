const servicos = [
  { n: "01", t: "Troca de tela", d: "Tela trincada, manchas ou falha no toque." },
  { n: "02", t: "Troca de bateria", d: "O celular descarrega rápido ou desliga sozinho." },
  { n: "03", t: "Conector de carga", d: "Não carrega, ou só carrega numa posição." },
  { n: "04", t: "Software", d: "Lentidão, travamentos, atualização e backup." },
  { n: "05", t: "Outros eletrônicos", d: "Caixinhas de som, relógios e mais." },
  { n: "06", t: "Orçamento sem compromisso", d: "Traga o aparelho ou mande uma foto pelo WhatsApp." },
];

export function Servicos() {
  return (
    <section id="servicos" className="scroll-mt-24 py-20 sm:py-28">
      <div className="wrap">
        <span className="eyebrow">Assistência técnica</span>
        <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(30px,4.6vw,56px)] font-extrabold leading-[1.02] tracking-[-0.03em]">
          O que a gente conserta
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {servicos.map((s) => (
            <li key={s.n} className="card p-6">
              <span className="font-display text-sm font-bold text-brand">{s.n}</span>
              <h3 className="mt-3 font-display text-xl font-bold tracking-[-0.01em]">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink/70">{s.d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-ink/60">Todo serviço sai com garantia. O prazo é combinado na entrega do aparelho.</p>
      </div>
    </section>
  );
}
