import type { Metadata } from "next";
import { PaginaLegal } from "@/components/painel/PaginaLegal";

export const metadata: Metadata = { title: "Termos de uso | MarcosLab CRM" };

export default function Termos() {
  return (
    <PaginaLegal titulo="Termos de uso" atualizado="22/12/2026">
      <p>Estes termos valem para o uso do MarcosLab CRM, o painel de atendimento, funil, ordens de serviço, estoque e financeiro usado pela loja contratante.</p>
      <h2>1. Quem usa</h2>
      <p>O acesso é pessoal. Cada pessoa da equipe usa o próprio usuário e senha, criados pelo responsável da loja, e responde pelo que faz com eles.</p>
      <h2>2. O que a loja pode fazer</h2>
      <p>Cadastrar clientes, conversar pelo WhatsApp, abrir e acompanhar ordens de serviço, registrar vendas, estoque e lançamentos financeiros, sempre para a própria operação e dentro da lei.</p>
      <h2>3. O que não é permitido</h2>
      <p>Usar o sistema para enviar mensagens sem consentimento do cliente, tentar acessar dados de outras contas, burlar a segurança ou revender o acesso.</p>
      <h2>4. Agente de IA e WhatsApp</h2>
      <p>A agente responde com base nos cadastros da loja (horários, preços, estoque). A loja é responsável por manter essas informações corretas. O WhatsApp é conectado pela loja e segue as regras da própria plataforma.</p>
      <h2>5. Disponibilidade</h2>
      <p>Trabalhamos para manter o sistema no ar, mas pode haver pausas para manutenção ou falhas de terceiros (internet, WhatsApp, provedores de pagamento).</p>
      <h2>6. Contato</h2>
      <p>Dúvidas sobre estes termos: fale com a MarcosLab pelo WhatsApp (61) 99907-5453.</p>
    </PaginaLegal>
  );
}
