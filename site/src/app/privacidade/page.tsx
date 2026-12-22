import type { Metadata } from "next";
import { PaginaLegal } from "@/components/painel/PaginaLegal";

export const metadata: Metadata = { title: "Privacidade | MarcosLab CRM" };

export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de privacidade" atualizado="22/12/2026">
      <p>Esta política explica como o MarcosLab CRM trata dados pessoais, de acordo com a Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>1. Que dados guardamos</h2>
      <p>Dados que a loja cadastra ou recebe dos clientes: nome, telefone/WhatsApp, e-mail, endereço, aparelhos, ordens de serviço, garantias, compras e o histórico das conversas de atendimento. Da equipe: nome, usuário e registro de acesso.</p>
      <h2>2. Para que usamos</h2>
      <p>Para atender o cliente, organizar ordens de serviço e vendas, avisar sobre garantia, retirada e orçamento, e gerar os indicadores da loja. Mensagens de promoção só saem para quem deu consentimento.</p>
      <h2>3. Quem acessa</h2>
      <p>Só a equipe da loja, conforme o perfil de cada um (dono, balcão, técnico), e a MarcosLab quando precisa dar suporte. Os dados não são vendidos nem compartilhados para propaganda.</p>
      <h2>4. Serviços de terceiros</h2>
      <p>Para funcionar, o sistema usa provedores de WhatsApp e de inteligência artificial. Eles recebem só o necessário para enviar e responder as mensagens.</p>
      <h2>5. Segurança</h2>
      <p>Acesso por senha, sessão protegida e registro das ações. Senhas e chaves ficam guardadas de forma segura e não aparecem nos registros do sistema.</p>
      <h2>6. Seus direitos</h2>
      <p>O cliente pode pedir à loja para ver, corrigir ou apagar os seus dados, ou para deixar de receber mensagens. Dúvidas: MarcosLab, WhatsApp (61) 99907-5453.</p>
    </PaginaLegal>
  );
}
