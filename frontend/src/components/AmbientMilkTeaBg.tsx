/**
 * Warm roasted-terracotta & cream milk-tea ambient decorative backdrop.
 * Zero gradients: layered solid organic waves, crisp white-outlined flat stickers,
 * floating bubbles & cocoa corner arches positioned quietly in page margins.
 */
export function AmbientMilkTeaBg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Top-left subtle terracotta organic corner wave + white outline */}
      <svg
        viewBox="0 0 320 260"
        fill="none"
        className="hidden lg:block absolute -top-6 -left-10 w-[260px] xl:w-[310px] h-auto opacity-85"
      >
        <path
          d="M 0 0 H 240 C 215 72, 165 92, 118 118 C 68 145, 48 196, 0 220 Z"
          fill="#E49B7A"
          fillOpacity="0.28"
        />
        <path
          d="M 0 0 H 170 C 148 56, 108 76, 68 104 C 34 128, 18 158, 0 175 Z"
          fill="#D87245"
          fillOpacity="0.22"
        />
        {/* Crisp white-outlined floating bubbles */}
        <circle cx="152" cy="148" r="9" fill="#F5DFD6" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="182" cy="122" r="5" fill="#F7BA6A" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="96" cy="186" r="6.5" fill="#8D4B28" fillOpacity="0.28" stroke="#FFFFFF" strokeWidth="2" />
      </svg>

      {/* Mid-left peeking layered wave sticker (only on wide screens so content stays spacious) */}
      <svg
        viewBox="0 0 150 260"
        fill="none"
        className="hidden 2xl:block absolute left-0 top-[44%] w-[124px] h-auto opacity-90"
      >
        {/* Crisp white-outlined terracotta wave card peeking from left edge */}
        <path
          d="M -10 24 H 76 C 98 24, 108 38, 104 60 L 88 214 C 86 232, 74 242, 56 242 H -10 Z"
          fill="#D87245"
          fillOpacity="0.88"
          stroke="#FFFFFF"
          strokeWidth="4"
        />
        {/* Milk foam wave band */}
        <path
          d="M -8 128 Q 22 114 48 128 T 96 126 L 91 174 Q 56 164 24 176 T -8 172 Z"
          fill="#F5DFD6"
        />
        {/* Deep cocoa bottom wave band */}
        <path
          d="M -8 174 Q 24 162 54 174 T 90 174 L 86 216 C 84 231, 74 239, 56 239 H -8 Z"
          fill="#8D4B28"
        />
        {/* Tiny milk-tea pearls & bubbles */}
        <circle cx="24" cy="204" r="7" fill="#6B361B" stroke="#B67652" strokeWidth="1.5" />
        <circle cx="56" cy="214" r="6" fill="#6B361B" stroke="#B67652" strokeWidth="1.5" />
        <circle cx="44" cy="190" r="5" fill="#6B361B" stroke="#B67652" strokeWidth="1.5" />
        <circle cx="62" cy="148" r="5" stroke="#FFFFFF" strokeWidth="2" fill="none" />
        <circle cx="32" cy="156" r="3" stroke="#FFFFFF" strokeWidth="1.8" fill="none" />
        {/* Creamy swirl cap on top */}
        <path
          d="M 10 24 C 12 6, 36 -2, 52 8 C 66 2, 82 12, 80 24 Z"
          fill="#FFFDF9"
          stroke="#E8D8C8"
          strokeWidth="1.8"
        />
      </svg>

      {/* Bottom-right warm cocoa quarter-circle + terracotta wave & sparkles */}
      <svg
        viewBox="0 0 320 260"
        fill="none"
        className="hidden lg:block absolute -bottom-4 -right-6 w-[250px] xl:w-[300px] h-auto opacity-90"
      >
        <path
          d="M 320 260 V 72 C 268 88, 224 114, 184 156 C 146 196, 108 228, 48 260 Z"
          fill="#F7BA6A"
          fillOpacity="0.28"
        />
        <path
          d="M 320 260 V 126 C 272 134, 232 162, 198 198 C 174 224, 152 244, 122 260 Z"
          fill="#D87245"
          fillOpacity="0.24"
        />
        {/* Deep roasted cocoa quarter-circle anchor in corner */}
        <path
          d="M 320 260 V 188 A 72 72 0 0 0 248 260 Z"
          fill="#8D4B28"
          fillOpacity="0.22"
        />
        {/* Crisp white-outlined bubbles & diamond sparkle */}
        <circle cx="192" cy="134" r="8" fill="#F5DFD6" stroke="#FFFFFF" strokeWidth="2.4" />
        <circle cx="222" cy="108" r="4.5" fill="#D87245" fillOpacity="0.55" stroke="#FFFFFF" strokeWidth="2" />
        <path
          d="M 150 186 L 153 194 L 161 197 L 153 200 L 150 208 L 147 200 L 139 197 L 147 194 Z"
          fill="#F7BA6A"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** Crisp white top-center dipped-wave notch (exact signature motif from reference card) */
export function TopWaveNotch({ fill = '#FFFBF5' }: { fill?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 18"
      fill="none"
      className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[112px] h-[16px] select-none"
    >
      <path
        d="M 0 0 H 120 C 92 0, 82 15, 60 15 C 38 15, 28 0, 0 0 Z"
        fill={fill}
      />
    </svg>
  );
}
