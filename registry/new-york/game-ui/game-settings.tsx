"use client";

import { useId, useState } from "react";
import { GameIcon } from "./game-icons";
import { gamePanelStyle } from "./game-button";
import { GameToggle } from "./game-toggle";

/** Game audio settings with independent switches and a native volume slider. */
export function GameSettings() {
  const id = useId();
  const [sound, setSound] = useState(true);
  const [music, setMusic] = useState(false);
  const [volume, setVolume] = useState(70);
  return (
    <div className="w-full max-w-[310px] p-4" style={gamePanelStyle}>
      <div className="flex items-center justify-between gap-3">
        <span
          id={`${id}-sound`}
          className="flex min-w-0 items-center gap-2 text-xs font-bold"
        >
          <GameIcon name="sound" size={29} />
          <span>Sound effects</span>
        </span>
        <GameToggle
          aria-labelledby={`${id}-sound`}
          checked={sound}
          onCheckedChange={setSound}
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span
          id={`${id}-music`}
          className="flex min-w-0 items-center gap-2 text-xs font-bold"
        >
          <GameIcon name="music" size={29} />
          <span>Background music</span>
        </span>
        <GameToggle
          aria-labelledby={`${id}-music`}
          checked={music}
          onCheckedChange={setMusic}
        />
      </div>
      <div className="mt-5 border-t border-[#667a9b50] pt-3">
        <label
          htmlFor={`${id}-volume`}
          className="flex justify-between text-xs font-bold text-[#c5d2e8]"
        >
          Master volume<span>{volume}%</span>
        </label>
        <input
          id={`${id}-volume`}
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          className="mt-3 h-2 w-full cursor-pointer accent-[#b7e867] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300"
        />
      </div>
    </div>
  );
}

export default GameSettings;
