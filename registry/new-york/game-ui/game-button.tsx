"use client";

import type { ComponentPropsWithRef, CSSProperties } from "react";

export const gameFont =
  '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
export const gameColors = {
  blue: ["#88e1ff", "#459fef", "#2867c8", "#194591"],
  gold: ["#fff08a", "#ffbf32", "#ff921b", "#b95118"],
  green: ["#e0ff8b", "#a3e34c", "#64bd28", "#367d24"],
  purple: ["#edb5ff", "#bd7bea", "#9250cf", "#60318f"],
  red: ["#ffb4aa", "#f77972", "#e34c52", "#a72e44"],
} as const;
export type GameColor = keyof typeof gameColors;

export const gamePanelStyle: CSSProperties = {
  fontFamily: gameFont,
  color: "#fff5dc",
  background: "linear-gradient(145deg, #344d70, #20304e)",
  border: "3px solid #20263e",
  borderRadius: 18,
  boxShadow:
    "inset 0 2px 0 #ffffff25, inset 0 -3px 0 #101c3640, 0 4px 0 #141f35",
};

/** Chunky beveled game button with five colors, three sizes and native button props. */
export interface GameButtonProps extends ComponentPropsWithRef<"button"> {
  color?: GameColor;
  size?: "sm" | "md" | "lg" | "icon";
}

export function GameButton({
  color = "blue",
  size = "md",
  children,
  className = "",
  style,
  ref,
  type = "button",
  ...props
}: GameButtonProps) {
  const [top, middle, bottom, shadow] = gameColors[color];
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 transition-[transform,filter,box-shadow] duration-150 hover:brightness-110 active:translate-y-[3px] active:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-sky-300 disabled:pointer-events-none disabled:grayscale disabled:opacity-50 motion-reduce:transition-none ${className}`}
      style={{
        fontFamily: gameFont,
        fontWeight: 900,
        color: "#fffdf1",
        border: "3px solid #29263e",
        borderRadius: size === "sm" ? 11 : 15,
        background: `linear-gradient(${top}, ${middle} 48%, ${bottom} 49%, ${middle} 110%)`,
        boxShadow: `inset 0 3px 0 #ffffff90, inset 0 -4px 0 ${shadow}, inset 0 -6px 0 #ffffff35, 0 4px 0 #1b253d, 0 7px 10px #15234025`,
        height: size === "sm" ? 39 : size === "lg" ? 70 : 54,
        minWidth: size === "icon" ? 54 : undefined,
        padding:
          size === "icon"
            ? "0 8px 4px"
            : size === "sm"
              ? "0 13px 4px"
              : "0 22px 5px",
        fontSize: size === "lg" ? 26 : size === "sm" ? 14 : 20,
        textShadow: "0 2px 0 #25243c",
        WebkitTextStroke: "1px #302b42",
        paintOrder: "stroke fill",
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
}

export default GameButton;
