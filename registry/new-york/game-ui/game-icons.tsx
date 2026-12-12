import type { ReactNode, SVGProps } from "react";

/** Illustrated SVG game icons with editable size, accessible labels and no image assets. */
const artwork: Record<string, ReactNode> = {
  coin: (
    <>
      <g transform="rotate(18 32 32)">
        <ellipse fill="#e27a10" cx="32" cy="34" rx="25" ry="27" />
        <ellipse
          fill="#ffda32"
          stroke="#893f14"
          cx="32"
          cy="30"
          rx="25"
          ry="26"
        />
        <circle fill="#f59c11" stroke="#ffee71" cx="32" cy="30" r="19" />
        <path fill="#ffeb48" stroke="#da7110" d="M32 14 45 27 32 46 19 27Z" />
        <path stroke="none" fill="#fff589" d="M32 15v15l-12-3Z" />
      </g>
      <path fill="none" stroke="white" d="M14 20Q17 13 25 11" />
    </>
  ),
  elixir: (
    <>
      <path
        fill="#7b24ce"
        d="M32 3C28 16 9 27 9 41a23 20 0 0 0 46 0C55 27 40 17 32 3Z"
      />
      <path
        fill="#d650ff"
        stroke="none"
        d="M32 9C25 22 13 29 13 40c1 16 29 17 35 2 4-8-9-20-16-33"
      />
      <path stroke="#ffa8ff" strokeWidth="6" d="M20 39q1-5 6-10" />
      <circle fill="white" stroke="none" cx="28" cy="24" r="3" />
    </>
  ),
  gem: (
    <>
      <path fill="#0ba453" d="M4 25 17 8h31l13 17-29 33Z" />
      <path
        fill="#74ff42"
        stroke="#14562e"
        strokeWidth="2"
        d="M5 25h55L47 10H18Z"
      />
      <path fill="#45ef48" stroke="none" d="M19 26h26L32 55Z" />
      <path fill="#bcff78" stroke="none" d="M20 24 28 10h8l9 14Z" />
      <path fill="#efffbf" stroke="none" d="M8 24 19 11h8l-9 13Z" />
    </>
  ),
  trophy: (
    <>
      <path
        fill="#ffc41b"
        d="M20 15H4q0 22 21 23h13q21-1 22-23H45v7h7q-2 8-11 8H22q-9 0-10-8h8Z"
      />
      <path
        fill="#ffb611"
        d="M15 8h34c0 22-5 30-13 33v7l9 4v5H19v-5l9-4v-7Q15 37 15 8Z"
      />
      <path stroke="#ffef7c" d="M21 15q0 13 5 16" />
      <path fill="#ffe559" d="M13 7h38v7H13Z" />
    </>
  ),
  knight: (
    <>
      <path fill="#d53320" d="M31 16C24 4 46-3 57 9 48 6 46 15 48 19Z" />
      <path
        fill="#628bc3"
        d="M10 34Q10 12 32 11q22 1 22 23l3 16-14 8-11-5-12 5-13-8Z"
      />
      <path
        fill="#162548"
        d="M12 32 32 38 53 32 51 43 40 46 38 57 26 57 23 46 13 43Z"
      />
      <path fill="#b7dcff" stroke="none" d="M14 29Q17 13 33 14l-7 4-4 12Z" />
      <path
        fill="#ffbd24"
        d="M26 12 32 8l6 4-3 22 21-6v7l-19 7-5 18-5-18-19-7v-7l21 6Z"
      />
      <path stroke="#fff6a1" d="m31 15 1 14" />
    </>
  ),
  hammer: (
    <>
      <g transform="rotate(38 32 32)">
        <rect x="25" y="16" width="14" height="46" rx="4" fill="#b75921" />
        <path stroke="#ffb940" d="M30 32v23" />
        <path fill="#a1bed7" d="M7 7h45l5 5v15l-5 4H7Z" />
        <path fill="#e6f8ff" stroke="none" d="M9 9h41l5 5H9Z" />
        <path fill="#5d759b" stroke="none" d="M9 23h46v3l-4 3H9Z" />
        <rect x="21" y="5" width="19" height="28" rx="3" fill="#ffac21" />
        <path fill="#fff085" stroke="#995526" d="m30 11 6 8-6 7-6-7Z" />
      </g>
    </>
  ),
  scroll: (
    <>
      <path fill="#b26b24" d="M11 15Q10 4 18 5h37q9 0 5 13H38L20 52H7Z" />
      <path fill="#ffe6a2" d="M53 5Q47 5 48 16l-3 37-4 5H13L17 9l-3-4Z" />
      <path fill="#edac54" d="M38 58H10Q2 57 5 45h32q-3 9 5 12Z" />
      <path stroke="#a96a35" d="M24 16h16M23 23h13M22 30h11" />
      <path fill="#e12725" d="M39 39 34 57l8-4 6 6 2-20Z" />
      <circle cx="45" cy="37" r="10" fill="#ff4730" />
      <circle cx="45" cy="37" r="5" fill="#ffd557" stroke="none" />
    </>
  ),
  settings: (
    <>
      <path
        fill="#fff9e8"
        d="M26 5h12l2 7 6 3 7-3 6 11-6 5v8l6 5-6 11-7-3-6 3-2 7H26l-2-7-6-3-7 3-6-11 6-5v-8l-6-5 6-11 7 3 6-3Z"
      />
      <circle cx="32" cy="32" r="10" fill="#5679a6" />
    </>
  ),
  chest: (
    <>
      <path d="M5 30V19Q5 8 17 8h30q12 0 12 11v11Z" fill="#bf5525" />
      <path fill="#894221" d="M6 30h52v25H6Z" />
      <path fill="#ffbe22" d="M8 9h9v45H8zM47 9h9v45h-9z" />
      <path fill="#ffdd41" d="M3 25h58v9H3zM4 49h56v8H4z" />
      <path fill="#ffbf21" d="M23 25h18v16H23Z" />
      <circle cx="32" cy="32" r="3" />
    </>
  ),
  plus: (
    <>
      <path fill="white" d="M24 8h16v16h16v16H40v16H24V40H8V24h16Z" />
    </>
  ),
  minus: (
    <>
      <path fill="white" d="M7 24h50v16H7Z" />
    </>
  ),
  refresh: (
    <>
      <path
        fill="#fff"
        stroke="none"
        d="M6 34c0-15 21-22 40-15V9l14 16-17 10 2-9C29 20 14 27 14 34s15 11 27 8l3 7C25 55 6 47 6 34"
      />
    </>
  ),
  home: (
    <>
      <path fill="white" d="M3 30 32 6l29 24-8 1v25H37V40H27v16H11V31Z" />
    </>
  ),
  expand: (
    <>
      <path
        fill="white"
        d="M6 6h20v10H16v10H6Zm32 0h20v20H48V16H38ZM6 38h10v10h10v10H6Zm42 0h10v20H38V48h10Z"
      />
    </>
  ),
  swords: (
    <>
      <g transform="rotate(-43 32 32)">
        <path fill="#bd7731" d="M27 39h10v23H27Z" />
        <path fill="#accbea" d="M24 37V10l8-10 8 10v27Z" />
        <path fill="white" stroke="none" d="M26 35V11l6-8v32Z" />
        <rect x="15" y="35" width="34" height="8" rx="3" fill="#ffc21d" />
        <path fill="#ffd12c" d="m32 32 7 7-7 7-7-7Z" />
        <path stroke="#ffdc64" d="M28 56h8" />
      </g>
      <g transform="rotate(43 32 32)">
        <path fill="#bd7731" d="M27 39h10v23H27Z" />
        <path fill="#accbea" d="M24 37V10l8-10 8 10v27Z" />
        <path fill="white" stroke="none" d="M26 35V11l6-8v32Z" />
        <rect x="15" y="35" width="34" height="8" rx="3" fill="#ffc21d" />
        <path fill="#ffd12c" d="m32 32 7 7-7 7-7-7Z" />
        <path stroke="#ffdc64" d="M28 56h8" />
      </g>
    </>
  ),
  sword: (
    <>
      <path fill="#bd7731" d="M27 39h10v23H27Z" />
      <path fill="#accbea" d="M24 37V10l8-10 8 10v27Z" />
      <path fill="white" stroke="none" d="M26 35V11l6-8v32Z" />
      <rect x="15" y="35" width="34" height="8" rx="3" fill="#ffc21d" />
      <path fill="#ffd12c" d="m32 32 7 7-7 7-7-7Z" />
      <path stroke="#ffdc64" d="M28 56h8" />
    </>
  ),
  shield: (
    <>
      <path fill="#5aa9f3" d="M32 4 55 13v20c0 14-23 27-23 27S9 47 9 33V13Z" />
      <path fill="#a5e0ff" d="m32 12 15 6v15c0 8-15 18-15 18Z" />
      <path stroke="#ffe482" strokeWidth="5" d="M32 16v28M21 28h22" />
    </>
  ),
  heart: (
    <>
      <path fill="#f14b66" d="M32 57 7 32C-8 12 17-2 32 16 47-2 72 12 57 32Z" />
      <path fill="none" stroke="#ffbcc9" strokeWidth="5" d="M12 24q0-10 10-9" />
    </>
  ),
  star: (
    <>
      <path
        fill="#ffcb35"
        d="m32 3 9 18 20 3-15 15 4 21-18-10-18 10 4-21L3 24l20-3Z"
      />
      <path fill="#fff19e" stroke="none" d="m32 9 1 24-23-7 16-2Z" />
    </>
  ),
  crown: (
    <>
      <path fill="#ffbd25" d="M9 18 22 30 32 9l10 21 13-12-5 34H14Z" />
      <path fill="#ffde64" d="M13 46h38v11H13Z" />
      <circle fill="#e9605f" cx="32" cy="37" r="5" />
    </>
  ),
  key: (
    <>
      <g transform="rotate(35 32 32)">
        <circle fill="#ffd54e" cx="31" cy="18" r="14" />
        <circle fill="#a86b33" cx="31" cy="18" r="5" />
        <path fill="#ffd54e" d="M26 32h10v27H24v-8h-6v-8h8Z" />
      </g>
    </>
  ),
  lock: (
    <>
      <path
        fill="none"
        stroke="#9eabc0"
        strokeWidth="8"
        d="M18 28V17a14 14 0 0 1 28 0v11"
      />
      <rect fill="#ffca3a" x="10" y="25" width="44" height="33" rx="7" />
      <path d="M29 40h6v10h-6Z" />
    </>
  ),
  bolt: (
    <>
      <path fill="#ffe44d" d="M35 2 9 36h19l-2 26 29-38H35Z" />
      <path fill="#fff5ba" stroke="none" d="m34 9-18 24h12Z" />
    </>
  ),
  fire: (
    <>
      <path
        fill="#ff862e"
        d="M35 3c4 18 20 22 20 37a23 21 0 0 1-46 0c0-9 6-18 11-23l2 15C31 24 25 12 35 3Z"
      />
      <path
        fill="#ffe969"
        d="M32 31c0 11-12 12-12 20 4 9 21 11 25 0 1-7-7-13-13-20Z"
      />
    </>
  ),
  potion: (
    <>
      <path fill="#b2e9fc" d="M24 5h16v18l13 20c10 20-52 20-42 0l13-20Z" />
      <path fill="#b965f1" d="M19 35h26l7 13c3 10-43 10-40 0Z" />
      <rect fill="#b87b4b" x="22" y="3" width="20" height="10" rx="3" />
      <path stroke="white" strokeWidth="4" d="m20 40-3 7" />
    </>
  ),
  wood: (
    <>
      <path fill="#ae6239" d="m9 35 30-24 17 19-29 26Z" />
      <ellipse
        fill="#edb873"
        cx="18"
        cy="45"
        rx="12"
        ry="15"
        transform="rotate(-40 18 45)"
      />
      <path fill="none" stroke="#95522d" d="M15 36q14 1 9 15M32 25l10 8" />
    </>
  ),
  stone: (
    <>
      <path fill="#8c9cae" d="m4 43 8-23L34 7l20 16 6 24-20 11-25-2Z" />
      <path fill="#bccbd8" d="m12 20 22-13 5 27-23 8Z" />
      <path fill="#65748c" d="m39 34 15-11 6 24-20 11Z" />
    </>
  ),
  food: (
    <>
      <path
        fill="#f1a627"
        d="M32 9C12-5 7 27 18 50c9 17 31 8 33-10C66 21 48 8 32 9Z"
      />
      <path fill="#71be45" d="M32 13C27-1 43 0 49 4c-1 9-8 13-17 9Z" />
      <path fill="none" stroke="#ffe794" strokeWidth="5" d="M19 21q-5 8 0 18" />
    </>
  ),
  bag: (
    <>
      <path fill="#c48a55" d="m19 18 26 1-5 9c26 27 14 33-8 33S-2 53 24 28Z" />
      <path fill="#eac18a" d="M18 4h28l-6 16H24Z" />
      <path stroke="#72553d" strokeWidth="5" d="M21 24h22" />
      <circle fill="#ffcf45" cx="32" cy="43" r="9" />
    </>
  ),
  map: (
    <>
      <path fill="#f4dda0" d="m4 14 18-7 20 7 18-7v43l-18 7-20-7-18 7Z" />
      <path fill="#b0cd7b" d="m22 7 20 7v43l-20-7Z" />
      <path
        fill="none"
        stroke="#b47547"
        strokeDasharray="3 5"
        d="m12 39 14-12 18 9 9-12"
      />
      <path stroke="#d95845" d="m45 19 11 9m-1-10-10 11" />
    </>
  ),
  flag: (
    <>
      <path fill="#e94b49" d="M14 7h40l-9 13 9 14H14Z" />
      <path stroke="#c5a175" strokeWidth="6" d="M13 5v55" />
    </>
  ),
  bow: (
    <>
      <path fill="none" stroke="#c88a45" strokeWidth="7" d="M12 6q58 26 0 52" />
      <path
        fill="none"
        stroke="#f6dfae"
        strokeWidth="2"
        d="m12 6 22 26-22 26"
      />
      <path stroke="#b7c9da" strokeWidth="4" d="M6 32h49" />
      <path fill="#cadce8" d="m48 24 12 8-12 8Z" />
    </>
  ),
  helmet: (
    <>
      <path fill="#aabace" d="M8 43V31a24 24 0 0 1 48 0v12L40 57H24Z" />
      <path fill="#6d86a6" d="M32 8q23 0 24 24v11L40 57h-8Z" />
      <path fill="#233550" d="M12 29h15v10H12Zm25 0h15v10H37Z" />
      <path fill="#ffce44" d="M28 7h8v50h-8Z" />
    </>
  ),
  boots: (
    <>
      <path fill="#bb7744" d="M25 5h25l-4 31 9 8v13H7V44l16-7Z" />
      <path fill="#e8b16c" d="M23 5h29v12H23Z" />
      <path fill="#79513e" d="M6 50h50v10H6Z" />
    </>
  ),
  ring: (
    <>
      <circle
        fill="none"
        stroke="#e4a32a"
        strokeWidth="11"
        cx="32"
        cy="39"
        r="17"
      />
      <path fill="#83e8ff" d="m17 14 8-10h14l8 10-15 17Z" />
      <path fill="#d3f7ff" stroke="none" d="m25 6-5 8h12V6Z" />
    </>
  ),
  skull: (
    <>
      <path fill="#f9edcf" d="M9 27a23 23 0 0 1 46 0v15l-8 4v12H17V46l-8-4Z" />
      <circle cx="22" cy="31" r="7" />
      <circle cx="43" cy="31" r="7" />
      <path d="m32 38 4 8h-8Z" />
      <path d="M26 51v8m12-8v8" />
    </>
  ),
  gift: (
    <>
      <rect fill="#f5727b" x="9" y="25" width="46" height="33" rx="3" />
      <path fill="#ffe17b" d="M27 22h10v36H27Z" />
      <rect fill="#ff9b9d" x="5" y="18" width="54" height="12" rx="3" />
      <path
        fill="none"
        stroke="#ffcf54"
        strokeWidth="6"
        d="M31 18C2 19 18-8 31 18Zm2 0C62 19 46-8 33 18Z"
      />
    </>
  ),
  clock: (
    <>
      <circle fill="#e1a53c" cx="32" cy="33" r="27" />
      <circle fill="#fff0c2" cx="32" cy="33" r="21" />
      <path stroke="#805a42" strokeWidth="4" d="M32 18v15l10 6" />
    </>
  ),
  mail: (
    <>
      <rect fill="#fae8b4" x="5" y="12" width="54" height="40" rx="5" />
      <path fill="#e4c48c" d="m6 15 26 23 26-23" />
      <circle fill="#e85b56" cx="33" cy="35" r="7" />
    </>
  ),
  sound: (
    <>
      <path fill="#8cccf8" d="M5 24h12L33 9v46L17 40H5Z" />
      <path
        fill="none"
        stroke="#d9eeff"
        strokeWidth="5"
        d="M42 22q11 10 0 20m8-29q21 19 0 38"
      />
    </>
  ),
  music: (
    <>
      <path fill="#c18af4" d="M25 13 54 5v35H43V19L25 24v25H14V13Z" />
      <ellipse fill="#e0b5ff" cx="16" cy="49" rx="12" ry="9" />
      <ellipse fill="#e0b5ff" cx="45" cy="40" rx="12" ry="9" />
    </>
  ),
  play: (
    <>
      <path fill="#fff3cc" d="M17 7 56 32 17 57Z" />
    </>
  ),
  pause: (
    <>
      <path fill="#fff3cc" d="M12 8h14v48H12Zm26 0h14v48H38Z" />
    </>
  ),
  check: (
    <>
      <path fill="#e8ffd1" d="m6 31 11-10 11 12L49 8l11 10-32 38Z" />
    </>
  ),
  close: (
    <>
      <path
        fill="#fff1dc"
        d="m12 5 20 20L52 5l7 7-20 20 20 20-7 7-20-20-20 20-7-7 20-20L5 12Z"
      />
    </>
  ),
  chevron: (
    <>
      <path fill="#fff1dc" d="m7 19 25 20 25-20v14L32 53 7 33Z" />
    </>
  ),
  sparkle: (
    <>
      <path fill="#ffdf68" d="m32 2 8 22 22 8-22 8-8 22-8-22L2 32l22-8Z" />
    </>
  ),
  leaf: (
    <>
      <path fill="#7fce50" d="M55 6C12 1-3 29 16 48 38 67 61 41 55 6Z" />
      <path
        fill="none"
        stroke="#376a3d"
        strokeWidth="4"
        d="m8 58 36-36M25 40V24m1 16 16 1"
      />
    </>
  ),
  back: (
    <>
      <path fill="#fff1dc" d="M29 7 4 32l25 25V41h30V23H29Z" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type GameIconName = keyof typeof artwork;
export const gameIconNames = Object.keys(artwork) as GameIconName[];

export interface GameIconProps extends SVGProps<SVGSVGElement> {
  name: GameIconName;
  size?: number;
  label?: string;
}

export function GameIcon({
  name,
  size = 40,
  label,
  style,
  ...props
}: GameIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="#39233a"
      stroke="#302238"
      strokeWidth="3.3"
      strokeLinejoin="round"
      strokeLinecap="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{
        flexShrink: 0,
        overflow: "visible",
        filter: "drop-shadow(0 2px 0 #16233a25)",
        ...style,
      }}
      {...props}
    >
      {label && <title>{label}</title>}
      {artwork[name]}
    </svg>
  );
}

export default GameIcon;
