"use client";

import { GameButton, gamePanelStyle } from "./game-button";
import { GameIcon, type GameIconName } from "./game-icons";

/** Quest reward card with progress, reward amount and a claim action. */
export function GameQuest({
  title = "A little adventure",
  description = "Win 3 battles in the arena",
  progress = 3,
  total = 3,
  reward = 250,
  icon = "swords",
  claimed = false,
  onClaim,
}: {
  title?: string;
  description?: string;
  progress?: number;
  total?: number;
  reward?: number;
  icon?: GameIconName;
  claimed?: boolean;
  onClaim?: () => void;
}) {
  const target = Number.isFinite(total) && total > 0 ? total : 1;
  const current = Math.min(
    target,
    Math.max(0, Number.isFinite(progress) ? progress : 0),
  );
  const complete = current >= target;
  return (
    <div className="w-full max-w-[330px] p-4" style={gamePanelStyle}>
      <div className="flex items-center gap-3">
        <span className="rounded-xl border-2 border-[#506184] bg-[#1d2d48] p-2">
          <GameIcon name={icon} size={39} />
        </span>
        <div>
          <h3 className="text-base font-black text-[#fff2cb]">{title}</h3>
          <p className="mt-1 text-xs text-[#bdc9df]">{description}</p>
        </div>
      </div>
      <div
        role="progressbar"
        aria-label="Quest progress"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={current}
        className="mt-4 h-2.5 overflow-hidden rounded-full border-2 border-[#17213a] bg-[#17213a]"
      >
        <div
          className="h-full bg-gradient-to-b from-[#b8ef63] to-[#65b83d]"
          style={{ width: `${(current / target) * 100}%` }}
        />
      </div>
      <div className="mt-1.5 text-right text-[10px] font-bold text-[#b8c8e0]">
        {current} / {target} completed
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-black text-[#ffdc79]">
          <GameIcon name="coin" size={28} />
          {reward.toLocaleString("en-US")}
        </span>
        <GameButton
          size="sm"
          color="green"
          disabled={!complete || claimed || !onClaim}
          onClick={onClaim}
        >
          {claimed ? "Claimed" : complete ? "Claim reward" : "In progress"}
        </GameButton>
      </div>
    </div>
  );
}

export default GameQuest;
