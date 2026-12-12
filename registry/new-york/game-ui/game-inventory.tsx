"use client";

import type { ComponentPropsWithRef } from "react";
import { GameIcon, type GameIconName } from "./game-icons";
import { gameColors, gameFont, type GameColor } from "./game-button";

/** Interactive inventory slot with item count, rarity and selected state. */
export function GameInventory({
  icon,
  label,
  count,
  rarity = "blue",
  selected = false,
  className = "",
  style,
  ref,
  ...props
}: ComponentPropsWithRef<"button"> & {
  icon?: GameIconName;
  label: string;
  count?: number;
  rarity?: GameColor;
  selected?: boolean;
}) {
  const [, middle, bottom] = gameColors[rarity];
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      aria-label={`${label}${count !== undefined ? `, ${count} items` : ""}`}
      aria-pressed={selected}
      className={`relative flex size-[68px] cursor-pointer items-center justify-center rounded-[14px] border-[3px] transition-[transform,filter] hover:-translate-y-1 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-sky-300 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none ${className}`}
      style={{
        fontFamily: gameFont,
        borderColor: selected ? "#fff09a" : "#1e2941",
        background: `linear-gradient(145deg, ${middle}45, ${bottom}60), #23314c`,
        boxShadow: `inset 0 2px #ffffff25, inset 0 -3px ${bottom}70, 0 3px #111d33${selected ? ", 0 0 0 2px #ca913d, 0 0 20px #ffcc3c25" : ""}`,
        ...style,
      }}
    >
      {icon ? (
        <GameIcon name={icon} size={43} />
      ) : (
        <span className="text-xl text-[#7f91ad]">+</span>
      )}
      {count !== undefined && (
        <span
          className="absolute right-1.5 bottom-0.5 text-xs font-black text-[#fff3ce]"
          style={{ textShadow: "0 2px #142038" }}
        >
          ×{count}
        </span>
      )}
    </button>
  );
}

export default GameInventory;
