"use client";

import { useEffect, useRef } from "react";

/**
 * Gives a grid card a shareable URL: the address bar's #hash follows the card in
 * view, and opening a link with that hash scrolls straight to the card.
 */
export default function CardAnchor({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const card = ref.current?.closest<HTMLElement>("[data-card]");
    if (!card) return;

    let timer: number | undefined;
    if (decodeURIComponent(window.location.hash.slice(1)) === id) {
      // grids load lazily and heavy cards settle late, so land once now and once after layout
      card.scrollIntoView({ block: "center" });
      timer = window.setTimeout(() => card.scrollIntoView({ block: "center", behavior: "smooth" }), 400);
    }

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || e.intersectionRatio < 0.6) return;
        if (window.location.hash.slice(1) === id) return;
        window.history.replaceState(window.history.state, "", `${window.location.pathname}#${id}`);
      },
      { threshold: [0.6] },
    );
    io.observe(card);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [id]);

  return <span ref={ref} hidden />;
}
