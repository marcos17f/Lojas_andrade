/** Mascote da Lojas Andrade: um celular simpático com o "A" da loja no lugar do curativo. Desenho próprio, em SVG. */
export function Mascote({ className = "", acenando = true }: { className?: string; acenando?: boolean }) {
  return (
    <svg viewBox="0 0 220 280" className={className} role="img" aria-label="Mascote da Lojas Andrade: um celular sorrindo">
      {/* braços */}
      <path d="M52 120 Q18 132 26 168" fill="none" stroke="#3538ff" strokeWidth="14" strokeLinecap="round" />
      <path d={acenando ? "M148 104 Q188 88 182 52" : "M148 120 Q182 132 176 168"} fill="none" stroke="#3538ff" strokeWidth="14" strokeLinecap="round" />
      <circle cx={acenando ? 182 : 176} cy={acenando ? 48 : 172} r="11" fill="#fff" />
      <circle cx="26" cy="172" r="11" fill="#fff" />
      {/* pernas e tênis */}
      <rect x="78" y="196" width="16" height="40" rx="6" fill="#3538ff" />
      <rect x="116" y="196" width="16" height="40" rx="6" fill="#3538ff" />
      <ellipse cx="84" cy="244" rx="24" ry="12" fill="#fff" />
      <ellipse cx="124" cy="244" rx="24" ry="12" fill="#fff" />
      <path d="M70 244h28M110 244h28" stroke="#3538ff" strokeWidth="4" strokeLinecap="round" />
      {/* corpo e tela */}
      <rect x="50" y="22" width="110" height="182" rx="26" fill="#3538ff" stroke="#1c1fc4" strokeWidth="4" />
      <rect x="61" y="36" width="88" height="154" rx="16" fill="#07070b" />
      {/* rosto */}
      <ellipse cx="86" cy="98" rx="10" ry="14" fill="#fff" />
      <ellipse cx="124" cy="98" rx="10" ry="14" fill="#fff" />
      <circle cx="88" cy="101" r="5" fill="#07070b" />
      <circle cx="122" cy="101" r="5" fill="#07070b" />
      <path d="M82 134 Q105 160 128 134 Z" fill="#fff" />
      {/* etiqueta com o A da loja */}
      <g transform="rotate(-18 136 44)">
        <rect x="112" y="30" width="48" height="26" rx="13" fill="#ffb020" />
        <text x="136" y="49" textAnchor="middle" fontSize="16" fontWeight="900" fill="#06060a" fontFamily="sans-serif">
          A
        </text>
      </g>
    </svg>
  );
}
