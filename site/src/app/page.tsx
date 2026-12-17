import { Cabecalho } from "@/components/Cabecalho";
import { Catalogo } from "@/components/Catalogo";
import { Hero } from "@/components/Hero";
import { Rodape } from "@/components/Rodape";
import { Servicos } from "@/components/Servicos";

export default function Home() {
  return (
    <>
      <Cabecalho />
      <main>
        <Hero />
        <Servicos />
        <Catalogo />
        <section className="faixa-garantia py-16 sm:py-20">
          <div className="wrap flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-[clamp(26px,3.6vw,44px)] font-extrabold leading-tight tracking-[-0.03em]">
                Tem uma garantia da Lojas Andrade?
              </h2>
              <p className="mt-2 max-w-[48ch] text-[#c9dafc]">Veja se ainda está valendo com o código do comprovante e os 4 últimos dígitos do seu telefone.</p>
            </div>
            <a className="btn btn-amber shrink-0" href="/consulta">
              Consultar garantia
            </a>
          </div>
        </section>
      </main>
      <Rodape />
    </>
  );
}
