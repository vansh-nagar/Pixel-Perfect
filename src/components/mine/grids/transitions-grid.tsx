"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import PixelPerfectMotion from "registry/new-york/transitions/pixel-perfect-motion";
import { PIXEL_WORDMARK_PATH } from "../landing-page/pixel-wordmark-path";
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
    name: "Pixel Perfect",
    description: "A logo animation on a vintage CRT.",
    component: (
      <PixelPerfectMotion
        studioPath="/transitions/pixel-perfect-motion"
        materials="/transitions/pixel-perfect-motion/materials.webp"
        wordmarkPath={PIXEL_WORDMARK_PATH}
      />
    ),
    registryName: "pixel-perfect-motion",
    className:
      "aspect-[4/3] sm:aspect-video sm:col-span-2 text-black [--muted-foreground:#555] [&>div:has(>p)]:bg-white/90 [&_button[aria-haspopup=menu]]:bg-white/90 [&_button[aria-haspopup=menu]]:text-black",
  },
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
