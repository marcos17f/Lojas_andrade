import { Bancada, Vitrine } from "@/components/Vitrine";
import { Cabecalho } from "@/components/loja/Cabecalho";
import { Estimador, Garantias } from "@/components/loja/Interativos";
import { Movimento } from "@/components/loja/Movimento";
import { Loja } from "@/components/loja/Produtos";
import { Revelar } from "@/components/loja/Revelar";
import { BannerAssistencia, CenaCelular, Confianca, Faq, Heroi, Rodape, Servicos } from "@/components/loja/Secoes";

export default function Home() {
  return (
    <Movimento>
      <Cabecalho />
      <main>
        <Heroi />
        <Confianca />
        <Loja />
        <BannerAssistencia />
        <Servicos />
        <CenaCelular />
        <div className="bloco-escuro pt-16">
          <Bancada />
          <Vitrine />
        </div>
        <Garantias />
        <Estimador />
        <Faq />
      </main>
      <Rodape />
      <Revelar />
    </Movimento>
  );
}
