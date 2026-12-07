"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import LayeredWipeGallery from "../../../../registry/new-york/transitions/layered-wipe-gallery";

type TransitionsGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
  /** Card sizing override; defaults to a wide 16:9 card. */
  className?: string;
};

export const TransitionsGridArr: TransitionsGridItem[] = [
  {
    name: "Layered Wipe Gallery",
    description:
      "Nested colour blocks sweep in from a corner on one eased curve, the next photo riding in last.",
    component: <LayeredWipeGallery />,
    registryName: "layered-wipe-gallery",
    className: "aspect-square",
  },
];

const TransitionsGrid = () => {
  return (
    <GridShell>
      {TransitionsGridArr.map((item) => (
        <GridCard
          key={item.registryName}
          name={item.name}
          description={item.description}
          registryName={item.registryName}
          className={item.className ?? "aspect-video sm:col-span-2"}
          fill
        >
          {item.component}
        </GridCard>
      ))}
    </GridShell>
  );
};

export default TransitionsGrid;
