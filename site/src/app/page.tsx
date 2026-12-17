import { Catalogo } from "@/components/Catalogo";
import { Estimador, Garantias } from "@/components/azul/Interativos";
import { Movimento } from "@/components/azul/Movimento";
import { Revelar } from "@/components/azul/Revelar";
import { CenaCelular, Claras, FaixaSemEnrolacao, Faq, Fim, Heroi, Marcas, Servicos } from "@/components/azul/Secoes";
import { Topo } from "@/components/azul/Topo";
import { Bancada, Vitrine } from "@/components/Vitrine";

export default function Home() {
  return (
    <Movimento>
      <Topo />
      <main>
        <Heroi />
        <FaixaSemEnrolacao />
        <Claras />
        <Marcas />
        <Servicos />
        <CenaCelular />
        <div className="sec-preta pt-4">
          <Bancada />
          <Vitrine />
        </div>
        <Garantias />
        <Estimador />
        <div className="catalogo-claro">
          <Catalogo />
        </div>
        <Faq />
      </main>
      <Fim />
      <Revelar />
    </Movimento>
  );
}
