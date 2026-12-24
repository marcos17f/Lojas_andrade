import { iso } from "./datas";

/** Períodos dos filtros do dashboard (sempre em horário de Brasília, que é o do navegador da loja). */
export type Preset = "hoje" | "semana" | "7d" | "15d" | "30d" | "mes" | "mesPassado" | "proximoMes" | "trimestre" | "ano" | "custom";

export const NOMES_PRESET: Record<Preset, string> = {
  hoje: "Hoje",
  semana: "Esta semana",
  "7d": "Últimos 7 dias",
  "15d": "Últimos 15 dias",
  "30d": "Últimos 30 dias",
  mes: "Este mês",
  mesPassado: "Mês passado",
  proximoMes: "Próximo mês",
  trimestre: "Este trimestre",
  ano: "Este ano",
  custom: "Personalizado",
};

export type Intervalo = { de: string; ate: string };

const dia = (a: number, m: number, d: number) => iso(new Date(a, m, d));

/** De e até (inclusive) do período; {@code custom} usa as datas escolhidas. */
export function intervalo(p: Preset, custom?: Intervalo, hoje = new Date()): Intervalo {
  const a = hoje.getFullYear(), m = hoje.getMonth(), d = hoje.getDate();
  switch (p) {
    case "hoje": return { de: dia(a, m, d), ate: dia(a, m, d) };
    case "semana": {
      const seg = d - ((hoje.getDay() + 6) % 7); // semana começa na segunda
      return { de: dia(a, m, seg), ate: dia(a, m, d) };
    }
    case "7d": return { de: dia(a, m, d - 6), ate: dia(a, m, d) };
    case "15d": return { de: dia(a, m, d - 14), ate: dia(a, m, d) };
    case "30d": return { de: dia(a, m, d - 29), ate: dia(a, m, d) };
    case "mes": return { de: dia(a, m, 1), ate: dia(a, m, d) };
    case "mesPassado": return { de: dia(a, m - 1, 1), ate: dia(a, m, 0) };
    case "proximoMes": return { de: dia(a, m + 1, 1), ate: dia(a, m + 2, 0) };
    case "trimestre": return { de: dia(a, m - (m % 3), 1), ate: dia(a, m, d) };
    case "ano": return { de: dia(a, 0, 1), ate: dia(a, m, d) };
    case "custom": return custom && custom.de <= custom.ate ? custom : { de: dia(a, m, 1), ate: dia(a, m, d) };
  }
}

/** O período de mesmo tamanho logo antes (para "comparado com"). */
export function anterior(i: Intervalo): Intervalo {
  const de = new Date(i.de + "T12:00:00"), ate = new Date(i.ate + "T12:00:00");
  const dias = Math.round((ate.getTime() - de.getTime()) / 86_400_000) + 1;
  return { de: iso(new Date(de.getFullYear(), de.getMonth(), de.getDate() - dias)), ate: iso(new Date(de.getFullYear(), de.getMonth(), de.getDate() - 1)) };
}

/** Cada dia do intervalo, em ISO. */
export function diasDe(i: Intervalo): string[] {
  const r: string[] = [];
  const d = new Date(i.de + "T12:00:00");
  while (iso(d) <= i.ate && r.length < 400) {
    r.push(iso(d));
    d.setDate(d.getDate() + 1);
  }
  return r;
}

export const br = (isoDia: string) => `${isoDia.slice(8, 10)}/${isoDia.slice(5, 7)}/${isoDia.slice(0, 4)}`;
export const dentro = (isoDataOuHora: string | null | undefined, i: Intervalo) => !!isoDataOuHora && isoDataOuHora.slice(0, 10) >= i.de && isoDataOuHora.slice(0, 10) <= i.ate;
