/**
 * Airy Naive-UI-style flat geometric flanking artworks anchored flush to the left & right
 * edges of the upper LeaderboardControls card so wide desktop screens (1600px–1920px+)
 * feel balanced and lively without empty side voids.
 * - Left piece sits lower; right piece sits higher (organic asymmetric balance).
 * - Both have flat roots glued directly behind the white card edge (zero awkward floating base).
 * - Pure flat Naive-UI colors (#18a058 emerald, #f7be2c yellow, #e8485f coral red, #2080f0 sky) · zero gradients.
 */

/** Left Controls flank: flat right anchor at x=240 glued seamlessly to card left border */
function LeftControlsArtwork() {
  return (
    <svg viewBox="0 0 240 270" fill="none" className="w-full h-auto block">
      {/* Soft warm pastel aura circles filling the open flank gently */}
      <circle cx="136" cy="148" r="84" fill="#fff5cc" opacity="0.82" />
      <circle cx="88" cy="198" r="50" fill="#d7f7e7" opacity="0.78" />
      <circle cx="176" cy="74" r="36" fill="#ffe4e9" opacity="0.72" />

      {/* Horizontal Naive-UI Red / Yellow / Green color-block bars extending left from x=242 */}
      <path d="M 242 54 H 176 A 12 12 0 0 0 176 78 H 242 Z" fill="#18a058" />
      <circle cx="192" cy="66" r="4.5" fill="#63e2b7" />
      <circle cx="152" cy="66" r="8" fill="#f7be2c" />

      {/* Main bold Coral-Red color bar + yellow half-sun perched on top */}
      <path d="M 242 94 H 116 A 17 17 0 0 0 116 128 H 242 Z" fill="#e8485f" />
      <rect x="174" y="107" width="38" height="8" rx="4" fill="#ff9bab" />
      <circle cx="144" cy="111" r="6" fill="#ffffff" />
      <path d="M 148 94 A 20 20 0 0 1 188 94 Z" fill="#f7be2c" />

      {/* Sunny-Yellow bar + sprouting emerald twin leaf at left tip */}
      <path d="M 242 142 H 134 A 15 15 0 0 0 134 172 H 242 Z" fill="#f7be2c" />
      <circle cx="204" cy="157" r="5" fill="#ffffff" />
      <circle cx="182" cy="157" r="5" fill="#e8485f" />
      <path d="M 119 157 C 102 150 92 134 106 128 C 118 124 124 142 119 157 Z" fill="#18a058" />
      <path d="M 119 157 C 100 160 88 174 102 182 C 114 188 122 170 119 157 Z" fill="#36ad6a" />

      {/* Layered Geometric Grass & Flower Cluster rooted right onto the card edge (x=242) */}
      <path d="M 242 178 C 206 184 176 196 150 218 C 184 214 214 204 242 194 Z" fill="#18a058" />
      <path d="M 242 198 C 212 208 188 224 166 246 C 198 238 222 226 242 214 Z" fill="#36ad6a" />
      <path d="M 242 176 A 32 32 0 0 0 242 240 Z" fill="#18a058" />
      <path d="M 242 196 A 22 22 0 0 0 242 240 Z" fill="#63e2b7" />

      {/* Circle-petal coral blossom blooming on the reaching blade */}
      <circle cx="148" cy="206" r="9" fill="#e8485f" />
      <circle cx="158" cy="216" r="9" fill="#e8485f" />
      <circle cx="138" cy="216" r="9" fill="#e8485f" />
      <circle cx="148" cy="226" r="9" fill="#e8485f" />
      <circle cx="148" cy="216" r="8" fill="#f7be2c" />

      {/* Creative Circle-Composed Mini Sun & Polka Accents floating in open left space */}
      <g>
        <circle cx="62" cy="112" r="24" fill="#f7be2c" />
        <circle cx="62" cy="112" r="13" fill="#ffe066" />
        <line x1="62" y1="74" x2="62" y2="83" stroke="#f7be2c" strokeWidth="4" strokeLinecap="round" />
        <line x1="62" y1="141" x2="62" y2="150" stroke="#f7be2c" strokeWidth="4" strokeLinecap="round" />
        <line x1="24" y1="112" x2="33" y2="112" stroke="#f7be2c" strokeWidth="4" strokeLinecap="round" />
        <line x1="91" y1="112" x2="100" y2="112" stroke="#f7be2c" strokeWidth="4" strokeLinecap="round" />
        <line x1="36" y1="86" x2="43" y2="93" stroke="#e8485f" strokeWidth="4" strokeLinecap="round" />
        <line x1="81" y1="131" x2="88" y2="138" stroke="#e8485f" strokeWidth="4" strokeLinecap="round" />
        <line x1="88" y1="86" x2="81" y2="93" stroke="#18a058" strokeWidth="4" strokeLinecap="round" />
        <line x1="43" y1="131" x2="36" y2="138" stroke="#18a058" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Playful floating geometric accents */}
      <circle cx="48" cy="196" r="14" fill="#36ad6a" />
      <circle cx="48" cy="196" r="6" fill="#ffffff" />
      <rect
        x="86"
        y="222"
        width="16"
        height="16"
        rx="4"
        transform="rotate(-18 86 222)"
        fill="#2080f0"
      />
      <path d="M 118 46 V 60 M 111 53 H 125" stroke="#e8485f" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="98" cy="166" r="6" fill="#e8485f" />
    </svg>
  );
}

/** Right Controls flank: flat left anchor at x=0 glued seamlessly to card right border */
function RightControlsArtwork() {
  return (
    <svg viewBox="0 0 240 270" fill="none" className="w-full h-auto block">
      {/* Soft pastel geometric aura circles warming the open right space */}
      <circle cx="106" cy="128" r="82" fill="#d7f7e7" opacity="0.72" />
      <circle cx="152" cy="186" r="52" fill="#ffe4e9" opacity="0.76" />
      <circle cx="62" cy="66" r="34" fill="#fff5cc" opacity="0.8" />

      {/* Bold Red / Yellow / Green half-rainbow arch glued flush along x=0 */}
      <path d="M -2 48 A 74 74 0 0 1 -2 196" stroke="#e8485f" strokeWidth="16" />
      <path d="M -2 67 A 55 55 0 0 1 -2 177" stroke="#f7be2c" strokeWidth="16" />
      <path d="M -2 86 A 36 36 0 0 1 -2 158" stroke="#18a058" strokeWidth="16" />

      {/* Lush geometric grass cushions anchoring rainbow ends right onto the card edge */}
      <circle cx="6" cy="48" r="20" fill="#18a058" />
      <circle cx="26" cy="56" r="12" fill="#63e2b7" />
      <circle cx="10" cy="42" r="5.5" fill="#ffe066" />

      <circle cx="6" cy="196" r="22" fill="#18a058" />
      <circle cx="28" cy="190" r="13" fill="#36ad6a" />
      <path d="M 0 206 C 32 204 58 214 78 232 C 48 230 22 224 0 218 Z" fill="#18a058" />
      <circle cx="14" cy="200" r="6" fill="#e8485f" />

      {/* Creative Circle-Composed Hot-Air Balloon floating in the open right flank */}
      <g transform="translate(116, 62)">
        {/* Strings & basket */}
        <line x1="34" y1="86" x2="38" y2="106" stroke="#262421" strokeWidth="2.4" />
        <line x1="62" y1="86" x2="58" y2="106" stroke="#262421" strokeWidth="2.4" />
        <rect x="32" y="106" width="32" height="20" rx="6" fill="#f7be2c" />
        <rect x="32" y="106" width="32" height="6" rx="3" fill="#e8485f" />
        {/* Balloon sphere */}
        <circle cx="48" cy="46" r="42" fill="#e8485f" />
        <ellipse cx="48" cy="46" rx="25" ry="42" fill="#f7be2c" />
        <ellipse cx="48" cy="46" rx="11" ry="42" fill="#18a058" />
        <rect x="6" y="41" width="84" height="9" rx="4.5" fill="#ffffff" opacity="0.92" />
        {/* Tiny emerald pennant */}
        <line x1="48" y1="4" x2="48" y2="-12" stroke="#262421" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 48 -12 L 66 -7 L 48 -1 Z" fill="#18a058" />
      </g>

      {/* Circle-composed little cloud & playful geometric dots */}
      <g fill="#ffffff">
        <circle cx="122" cy="214" r="13" />
        <circle cx="139" cy="210" r="17" />
        <circle cx="156" cy="216" r="12" />
      </g>

      <path
        d="M 104 34 L 107.5 42.5 L 116 46 L 107.5 49.5 L 104 58 L 100.5 49.5 L 92 46 L 100.5 42.5 Z"
        fill="#f7be2c"
      />
      <circle cx="204" cy="186" r="10" fill="#2080f0" opacity="0.9" />
      <rect
        x="184"
        y="40"
        width="14"
        height="14"
        rx="4"
        transform="rotate(22 184 40)"
        fill="#18a058"
      />
      <circle cx="88" cy="228" r="7" fill="#f7be2c" />
    </svg>
  );
}

export function ControlsSideArt() {
  return (
    <>
      {/* Left flank artwork (positioned slightly lower for natural asymmetric rhythm) */}
      <div
        aria-hidden="true"
        className="hidden min-[1400px]:block pointer-events-none select-none absolute right-full -mr-[2px] bottom-2 w-[96px] min-[1560px]:w-[168px] min-[1760px]:w-[236px] z-0"
      >
        <LeftControlsArtwork />
      </div>

      {/* Right flank artwork (positioned slightly higher for natural asymmetric rhythm) */}
      <div
        aria-hidden="true"
        className="hidden min-[1400px]:block pointer-events-none select-none absolute left-full -ml-[2px] top-1 w-[96px] min-[1560px]:w-[168px] min-[1760px]:w-[236px] z-0"
      >
        <RightControlsArtwork />
      </div>
    </>
  );
}
