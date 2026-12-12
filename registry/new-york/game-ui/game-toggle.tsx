"use client";

import { useState, type ComponentPropsWithRef } from "react";

/** Keyboard-accessible game switch with controlled and uncontrolled state. */
export interface GameToggleProps extends Omit<
  ComponentPropsWithRef<"button">,
  "onChange" | "defaultValue"
> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export function GameToggle({
  checked,
  defaultChecked = false,
  onCheckedChange,
  onClick,
  className = "",
  style,
  ref,
  ...props
}: GameToggleProps) {
  const [internal, setInternal] = useState(defaultChecked);
  const active = checked ?? internal;
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      role="switch"
      aria-checked={active}
      className={`relative h-9 w-[66px] shrink-0 cursor-pointer rounded-xl border-[3px] border-[#1b263e] transition-colors focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-sky-300 disabled:cursor-default disabled:opacity-50 ${className}`}
      style={{
        background: active ? "linear-gradient(#9cde4b,#53a832)" : "#18273f",
        boxShadow: "inset 0 2px 3px #0004, 0 2px #ffffff15",
        ...style,
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (checked === undefined) setInternal(!active);
        onCheckedChange?.(!active);
      }}
    >
      <span
        className="absolute top-0.5 h-[26px] w-[27px] rounded-lg border-2 border-[#26344b] bg-gradient-to-b from-[#fff9dc] to-[#d7cba8] shadow-[inset_0_2px_#fff,0_2px_#16233a80] transition-[left] duration-150 motion-reduce:transition-none"
        style={{ left: active ? 31 : 2 }}
      />
    </button>
  );
}

export default GameToggle;
