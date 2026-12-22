/** Marca do produto (MarcosLab CRM): símbolo "M" em degradê e o nome com "CRM" embaixo. */
export function MarcaMarcosLab({ tamanho = 44 }: { tamanho?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="MarcosLab CRM" role="img">
      <svg width={tamanho} height={tamanho} viewBox="0 0 48 48" aria-hidden>
        <defs>
          <linearGradient id="marcoslab-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2563eb" />
            <stop offset="1" stopColor="#6d28d9" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="13" fill="url(#marcoslab-g)" />
        <path d="M12 34V15.5c0-.9 1.1-1.4 1.8-.8L24 24.6l10.2-9.9c.7-.6 1.8-.1 1.8.8V34" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="34" r="2.6" fill="#fff" />
      </svg>
      <span className="grid leading-none">
        <span className="text-[22px] font-bold tracking-tight text-[#0a101f]">
          Marcos<span className="bg-gradient-to-r from-blue-600 to-violet-700 bg-clip-text text-transparent">Lab</span>
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-[10px] font-bold tracking-[0.3em] text-gray-500">
          <span className="h-px w-4 bg-gray-300" />CRM<span className="h-px w-4 bg-gray-300" />
        </span>
      </span>
    </span>
  );
}
