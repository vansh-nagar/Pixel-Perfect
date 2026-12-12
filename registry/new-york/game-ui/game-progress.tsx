"use client";

import { gameColors, gameFont, type GameColor } from "./game-button";
import { GameIcon, type GameIconName } from "./game-icons";

/** Labeled game progress meter for health, experience, mana and energy. */
export function GameProgress({
  label,
  value,
  max = 100,
  color = "green",
  icon,
}: {
  label: string;
  value: number;
  max?: number;
  color?: GameColor;
  icon?: GameIconName;
}) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const current = Math.min(
    limit,
    Math.max(0, Number.isFinite(value) ? value : 0),
  );
  const [top, middle, bottom] = gameColors[color];
  return (
    <div
      className="flex w-full items-center gap-3"
      style={{ fontFamily: gameFont }}
    >
      {icon && <GameIcon name={icon} size={35} />}
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex justify-between gap-3 text-xs font-bold text-[#f7ecd1]">
          <span>{label}</span>
          <span className="tabular-nums text-[#bcc8de]">
            {current} / {limit}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={current}
          className="h-[18px] overflow-hidden rounded-full border-[3px] border-[#1a233b] bg-[#142039] p-0.5 shadow-[inset_0_2px_3px_#0005]"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
            style={{
              width: `${(current / limit) * 100}%`,
              background: `linear-gradient(${top}, ${middle} 50%, ${bottom} 51%)`,
              boxShadow: "inset 0 1px #ffffff80",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default GameProgress;
