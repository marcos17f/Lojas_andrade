/** Dados fixos da loja (o site público não depende da API para mostrar o contato). */
export const LOJA_NOME = "Lojas Andrade";
export const WHATSAPP = "5589981379610";
export const INSTAGRAM = "lojas_andrade";

export const linkWhats = (texto?: string, numero = WHATSAPP) =>
  `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
