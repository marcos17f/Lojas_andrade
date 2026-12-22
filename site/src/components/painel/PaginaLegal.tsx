import { MarcaMarcosLab } from "./MarcaMarcosLab";

/** Moldura das páginas legais do MarcosLab CRM (termos de uso e privacidade). */
export function PaginaLegal({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: React.ReactNode }) {
  return (
    <div className="petshop crm min-h-svh bg-[#f3f4f6] px-4 py-10">
      <main className="mx-auto grid max-w-[760px] gap-6">
        <a href="/painel" className="w-fit"><MarcaMarcosLab tamanho={40} /></a>
        <article className="card grid gap-4 p-7 text-sm leading-relaxed text-gray-700 [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-gray-900">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{titulo}</h1>
            <p className="text-xs text-gray-500">Última atualização: {atualizado}</p>
          </div>
          {children}
        </article>
        <p className="text-center text-xs text-gray-500">
          © {new Date().getFullYear()} MarcosLab · <a className="font-semibold text-blue-700 hover:underline" href="https://wa.me/5561999075453" target="_blank" rel="noreferrer">(61) 99907-5453</a>
        </p>
      </main>
    </div>
  );
}
