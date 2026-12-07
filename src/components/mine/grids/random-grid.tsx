"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import PostageStamp from "../../../../registry/new-york/random/postage-stamp";
import PhoneShowcase from "../../../../registry/new-york/random/phone-showcase";
import ShelfGallery from "../../../../registry/new-york/random/shelf-gallery";
import DriftSpiral from "../../../../registry/new-york/random/drift-spiral";
import NameWheel from "../../../../registry/new-york/random/name-wheel";
import InkRally from "../../../../registry/new-york/random/ink-rally";
import PixelLens from "../../../../registry/new-york/random/pixel-lens";
import ElevationLoader from "../../../../registry/new-york/random/elevation-loader";
import IconSpecimen from "../../../../registry/new-york/random/icon-specimen";
import { isDev } from "@/lib/dev-only";

type RandomGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
};

export const RandomGridArr: RandomGridItem[] = [
  {
    name: "Postage Stamps",
    description:
      "A five-stamp set dealt onto a wheel one by one with an elastic pop, the fan turning to stay centred.",
    component: <PostageStamp />,
    registryName: "postage-stamp",
  },
  {
    name: "Phone Showcase",
    description:
      "A 3D phone inside a ring of ticks; each scroll step spins it a full 360° while its finish changes colour and the ring fills.",
    // Dev only: a local study model from gitignored public/_study. Production and
    // anyone installing the component get the built-in phone.
    component: isDev ? (
      <PhoneShowcase
        modelUrl="/_study/iphone-18-pro/RITPniWcLZbEFMu/RITPniWcLZbEFMu.gltf"
        transcoderPath="/_study/basis/"
      />
    ) : (
      <PhoneShowcase />
    ),
    registryName: "phone-showcase",
  },
  {
    name: "Shelf Gallery",
    description:
      "A WebGL card shelf on a visible scroll bar: scroll or drag and the cards slide along a centre line, grow toward the middle and lean when flung.",
    component: <ShelfGallery />,
    registryName: "shelf-gallery",
  },
  {
    name: "Drift Spiral",
    description:
      "A sideways helix of images and videos that drifts forever; its scroll bar scrubs the spiral, which bows with speed and folds away on click.",
    component: <DriftSpiral />,
    registryName: "drift-spiral",
  },
  {
    name: "Name Wheel",
    description:
      "Names on a 3D drum: scroll or drag and it rolls, the centred name turns solid while the rest fade and stretch away in perspective, with tick rulers tracking progress.",
    component: <NameWheel />,
    registryName: "name-wheel",
  },
  {
    name: "Ink Rally",
    description:
      "A tennis-pong game printed in two riso inks: move over the court to take the left paddle and beat a CPU that reacts a beat late.",
    component: <InkRally />,
    registryName: "ink-rally",
  },
  {
    name: "Pixel Lens",
    description:
      "A portrait through drifting gradient maps, with crop-marked windows that re-render the same spot as dither, halftone, pixel, mono and x-ray, snapping to a pixel grid as they reshuffle; a lens follows the cursor (click to switch its filter).",
    component: <PixelLens />,
    registryName: "pixel-lens",
  },
  {
    name: "Elevation Loader",
    description:
      "An observatory elevation plots itself line by line while a red progress line fills to 100%, then splits open onto the finished drawing; a crosshair reads out your coordinates.",
    component: <ElevationLoader />,
    registryName: "elevation-loader",
  },
  {
    name: "Icon Specimen",
    description:
      "A type-specimen wheel for icons: giant icons swing round an arc with sheared neighbours cropped at the edges; scroll, drag, arrow keys or scrub the icon index to spin it.",
    component: <IconSpecimen />,
    registryName: "icon-specimen",
  },
];

const RandomGrid = () => {
  return (
    <GridShell>
      {RandomGridArr.map((item) => (
        <GridCard
          key={item.registryName}
          name={item.name}
          description={item.description}
          registryName={item.registryName}
          className="aspect-video sm:col-span-2"
          fill
          bare
        >
          {item.component}
        </GridCard>
      ))}
    </GridShell>
  );
};

export default RandomGrid;
