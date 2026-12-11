"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import SignalGrid from "../../../../registry/new-york/svg/signal-grid";
import DotMatrixChart from "../../../../registry/new-york/svg/dot-matrix-chart";
import IsoBrickStack from "../../../../registry/new-york/svg/iso-brick-stack";
import DotMatrixIcons from "../../../../registry/new-york/svg/dot-matrix-icons";

type SvgGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
  /** Card sizing override; defaults to a wide 16:9 card. */
  className?: string;
};

export const SvgGridArr: SvgGridItem[] = [
  {
    name: "Signal Grid",
    description:
      "Signals glide across a dot grid; each dot floods with light from the point its line touches. Click a dot to send a new one.",
    component: <SignalGrid />,
    registryName: "signal-grid",
  },
  {
    name: "Dot Matrix Chart",
    description:
      "A rising trend lights up column by column across a faint dot grid, twinkles between rings and dots, then clears and redraws.",
    component: <DotMatrixChart />,
    registryName: "dot-matrix-chart",
    className: "aspect-square",
  },
  {
    name: "Iso Brick Stack",
    description:
      "Isometric bricks: baseplate studs pop up in a scatter, bricks drop in and squash onto them, then lift away and loop.",
    component: <IsoBrickStack />,
    registryName: "iso-brick-stack",
    className: "aspect-square",
  },
  {
    name: "Dot Matrix Icons",
    description:
      "24 dot-matrix icons on a 5×5 grid; hover one and it comes alive in orange, looping until you leave.",
    component: <DotMatrixIcons />,
    registryName: "dot-matrix-icons",
  },
];

const SvgGrid = () => {
  return (
    <GridShell>
      {SvgGridArr.map((item) => (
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

export default SvgGrid;
