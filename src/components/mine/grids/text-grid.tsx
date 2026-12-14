"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import PixelTextReveal from "../../../../registry/new-york/text/pixel-text-reveal";
import BandGlitchText from "../../../../registry/new-york/text/band-glitch-text";
import LineWipeText from "../../../../registry/new-york/text/line-wipe-text";

type TextGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
  /** Card sizing override; defaults to a wide 16:9 card. */
  className?: string;
};

export const TextGridArr: TextGridItem[] = [
  {
    name: "Pixel Text Reveal",
    description:
      "Each line resolves out of coarse pixels into crisp type, then words light up in reading order as you scroll.",
    component: <PixelTextReveal />,
    registryName: "pixel-text-reveal",
  },
  {
    name: "Band Glitch Text",
    description:
      "Hover a word and it splits into four horizontal bands that jump sideways a few times, then settle back.",
    component: <BandGlitchText />,
    registryName: "band-glitch-text",
  },
  {
    name: "Line Wipe Text",
    description:
      "A paragraph inks in line by line, a thin blue edge running ahead of each wipe as it scrolls into view. Click to replay.",
    component: <LineWipeText />,
    registryName: "line-wipe-text",
  },
];

const TextGrid = () => {
  return (
    <GridShell>
      {TextGridArr.map((item) => (
        <GridCard
          key={item.registryName}
          name={item.name}
          description={item.description}
          registryName={item.registryName}
          className={item.className ?? "aspect-video sm:col-span-2"}
          fill
          bare
        >
          {item.component}
        </GridCard>
      ))}
    </GridShell>
  );
};

export default TextGrid;
