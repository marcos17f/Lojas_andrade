// Mantém a API de produção acordada no horário da loja (o plano grátis do Render dorme após ~15 min sem uso).
// O Cloudflare chama este Worker a cada 10 min; ele só cutuca a API entre 07:30 e 22:00 de Brasília.

const API = "https://lojasandrade-api.onrender.com/api/saude";
const ABRE = 7 * 60 + 30;
const FECHA = 22 * 60;

/** Minutos desde a meia-noite em Brasília (UTC-3, sem horário de verão). */
export function minutosBrasilia(data) {
  return (((data.getUTCHours() - 3) * 60 + data.getUTCMinutes()) % 1440 + 1440) % 1440;
}

export function dentroDoHorario(data) {
  const m = minutosBrasilia(data);
  return m >= ABRE && m < FECHA;
}

export default {
  async scheduled(evento, env, ctx) {
    if (!dentroDoHorario(new Date(evento.scheduledTime))) return;
    ctx.waitUntil(fetch(API, { headers: { "user-agent": "acordador-lojasandrade" } }).catch(() => undefined));
  },
};
