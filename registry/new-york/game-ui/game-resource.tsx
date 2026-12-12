"use client";

import { GameButton, gamePanelStyle } from "./game-button";
import { GameIcon, type GameIconName } from "./game-icons";

/** Game currency counter with an optional accessible add-resource action. */
export function GameResource({
  icon = "coin",
  label = "Gold",
  value,
  onAdd,
}: {
  icon?: GameIconName;
  label?: string;
  value: number;
  onAdd?: () => void;
}) {
  return (
    <div
      aria-label={`${label}: ${value.toLocaleString("en-US")}`}
      className="relative flex h-12 min-w-0 items-center gap-3 pr-1.5 pl-11"
      style={{ ...gamePanelStyle, borderRadius: 14 }}
    >
      <GameIcon name={icon} size={49} className="absolute -left-4 -top-1" />
      <span
        className="flex-1 text-right text-xl font-black tabular-nums"
        style={{ textShadow: "0 2px #142139" }}
      >
        {value.toLocaleString("en-US")}
      </span>
      {onAdd && (
        <GameButton
          color="green"
          size="sm"
          aria-label={`Add ${label.toLowerCase()}`}
          onClick={onAdd}
          style={{
            padding: "0 4px 3px",
            width: 32,
            height: 33,
            borderWidth: 2,
          }}
        >
          <GameIcon name="plus" size={22} />
        </GameButton>
      )}
    </div>
  );
}

export default GameResource;
