"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import LayeredWipeGallery from "../../../../registry/new-york/transitions/layered-wipe-gallery";
import PixelSwapGallery from "../../../../registry/new-york/transitions/pixel-swap-image";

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
    component: <LayeredWipeGallery showCaption={false} />,
    registryName: "layered-wipe-gallery",
    className: "aspect-square",
  },
  {
    name: "Pixel Swap Image",
    description:
      "Hover an image: it breaks into coarse pixels, swaps to new art at the peak, then sharpens back.",
    component: <PixelSwapGallery />,
    registryName: "pixel-swap-image",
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
