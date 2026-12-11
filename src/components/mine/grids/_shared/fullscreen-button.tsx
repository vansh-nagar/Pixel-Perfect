"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Toggles fullscreen on the closest grid card, so the animation fills the screen. */
export default function FullscreenButton({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const sync = () => {
      const card = ref.current?.closest("[data-card]");
      setActive(!!card && document.fullscreenElement === card);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggle = () => {
    const card = ref.current?.closest<HTMLElement>("[data-card]");
    if (!card) return;
    if (document.fullscreenElement === card) document.exitFullscreen();
    else card.requestFullscreen?.().catch(() => {});
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={toggle}
      aria-label={active ? "Exit fullscreen" : "Fullscreen"}
      title={active ? "Exit fullscreen" : "Fullscreen"}
      className={cn(
        "grid size-7 place-items-center rounded-md border border-dashed bg-background/60 text-muted-foreground backdrop-blur-sm transition-colors hover:text-foreground",
        className,
      )}
    >
      {active ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
    </button>
  );
}
