import { INSTAGRAM, LOJA_NOME, linkWhats } from "@/lib/loja";

export function Rodape() {
  return (
    <footer className="bg-ink py-14 text-[#c9dafc]">
      <div className="wrap flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-2xl font-extrabold text-white">{LOJA_NOME}</p>
          <p className="mt-2 max-w-[40ch] text-sm">Assistência técnica de celulares e eletrônicos, películas e acessórios.</p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
          <li>
            <a href={linkWhats()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center">
              WhatsApp
            </a>
          </li>
          <li>
            <a href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center">
              Instagram
            </a>
          </li>
          <li>
            <a href="/consulta" className="inline-flex min-h-11 items-center">
              Consultar garantia
            </a>
          </li>
          <li>
            <a href="/painel" className="inline-flex min-h-11 items-center opacity-60">
              Área da loja
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
