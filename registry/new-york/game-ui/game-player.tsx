"use client";

import { GameIcon, type GameIconName } from "./game-icons";
import { gamePanelStyle } from "./game-button";

/** Player HUD with an illustrated avatar, level badge, rank and experience meter. */
export function GamePlayer({
  name = "Captain",
  level = 12,
  trophies = 1280,
  experience = 72,
  icon = "knight",
}: {
  name?: string;
  level?: number;
  trophies?: number;
  experience?: number;
  icon?: GameIconName;
}) {
  const xp = Math.min(
    100,
    Math.max(0, Number.isFinite(experience) ? experience : 0),
  );
  return (
    <div
      className="flex w-full max-w-[310px] items-center gap-4 p-4"
      style={gamePanelStyle}
    >
      <div className="relative flex size-[75px] shrink-0 items-center justify-center rounded-[18px] border-[3px] border-[#202a46] bg-gradient-to-b from-[#86d9ff] to-[#2863b7] shadow-[inset_0_3px_#c6eeff90,0_4px_#111d33]">
        <GameIcon name={icon} size={62} />
        <span
          aria-label={`Level ${level}`}
          className="absolute -bottom-3 -left-2 flex size-8 items-center justify-center rounded-xl border-2 border-[#21334c] bg-gradient-to-b from-[#65ddff] to-[#2484da] text-sm font-black text-white shadow-[inset_0_2px_#b9efff]"
        >
          {level}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xl font-black text-white">{name}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#ffda70]">
          <GameIcon name="trophy" size={25} />
          {trophies.toLocaleString("en-US")}
          <span className="sr-only">trophies</span>
        </p>
        <div
          role="progressbar"
          aria-label="Experience"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={xp}
          className="mt-2 h-2 overflow-hidden rounded-full border border-[#15213b] bg-[#16243c]"
        >
          <div
            className="h-full rounded-full bg-gradient-to-b from-[#7fdcff] to-[#4396e6]"
            style={{ width: `${xp}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default GamePlayer;
