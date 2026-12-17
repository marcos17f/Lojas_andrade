/** Datas ISO (AAAA-MM-DD) no fuso do navegador. */
const dois = (n: number) => String(n).padStart(2, "0");

export function iso(d: Date): string {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

export const hojeISO = () => iso(new Date());

export function somarDias(dataISO: string, dias: number): string {
  const [a, m, d] = dataISO.split("-").map(Number);
  return iso(new Date(a, m - 1, d + dias));
}

export function diasAte(dataISO: string, deISO = hojeISO()): number {
  const [a, m, d] = dataISO.split("-").map(Number);
  const [a2, m2, d2] = deISO.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(a2, m2 - 1, d2)) / 86_400_000);
}

export function formatarData(dataISO: string): string {
  const [a, m, d] = dataISO.split("-");
  return `${d}/${m}/${a}`;
}

export const mesAtual = () => hojeISO().slice(0, 7);

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Telefone para exibir: (89) 98137-9610. */
export function formatarTelefone(digitos: string | null | undefined): string {
  if (!digitos) return "—";
  const d = digitos.startsWith("55") && digitos.length >= 12 ? digitos.slice(2) : digitos;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}
