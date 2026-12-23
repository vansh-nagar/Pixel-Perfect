"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";
import TrafficPoster from "../../../../registry/new-york/random/traffic-poster";
import PostageStamp from "../../../../registry/new-york/random/postage-stamp";
import PhoneShowcase from "../../../../registry/new-york/random/phone-showcase";
import ShelfGallery from "../../../../registry/new-york/random/shelf-gallery";
import DriftSpiral from "../../../../registry/new-york/random/drift-spiral";
import NameWheel from "../../../../registry/new-york/random/name-wheel";
import InkRally from "../../../../registry/new-york/random/ink-rally";
import PixelLens from "../../../../registry/new-york/random/pixel-lens";
import BlackHole from "../../../../registry/new-york/random/black-hole";
import DotGlobe from "../../../../registry/new-york/random/dot-globe";
import PrismRing from "../../../../registry/new-york/random/prism-ring";
import CubeField from "../../../../registry/new-york/random/cube-field";
import NeonHarbor from "../../../../registry/new-york/random/neon-harbor";
import NightDrive from "registry/new-york/random/night-drive";
import Slipstream from "registry/new-york/random/slipstream/slipstream";
import SkyholdIsles from "../../../../registry/new-york/random/skyhold-isles";
import FlightGlobe from "../../../../registry/new-york/random/flight-globe";
import ParticleWordmark from "../../../../registry/new-york/random/particle-wordmark";
import { isDev } from "@/lib/dev-only";

type RandomGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
  cardClassName?: string;
};

export const RandomGridArr: RandomGridItem[] = [
  {
    name: "Night Drive",
    description: "Drive a classic 911 with WASD or the arrow keys. Hold Shift to boost, or type a speed.",
    component: (
      <NightDrive
        assets="/playground/night-drive"
        viewHref="/night-drive"
      />
    ),
    registryName: "night-drive",
    cardClassName: "aspect-[9/16] sm:col-span-2 sm:aspect-auto sm:h-[85svh]",
  },
  {
    name: "Slipstream",
    description: "Race seven rivals over three laps of a pixelated 3D circuit from the cockpit.",
    component: (
      <div className="absolute inset-0 bg-gradient-to-b from-[#333080] to-[#100e20] pt-11 pb-12">
        <Slipstream embedded />
      </div>
    ),
    registryName: "slipstream",
    cardClassName: "aspect-[3/5] sm:col-span-2 sm:aspect-[5/4] lg:aspect-[16/10] min-h-[420px]",
  },
  {
    name: "Traffic Poster",
    description: "Drag the striped pole to rotate it and tap each neon signal to toggle its light.",
    component: <TrafficPoster />,
    registryName: "traffic-poster",
    cardClassName: "aspect-[3/4] sm:col-span-2 sm:aspect-auto sm:h-[85svh]",
  },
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
    name: "Black Hole",
    description:
      "A ray-marched black hole that bends its molten accretion disk into a glowing arc, ringed by drifting stars.",
    component: <BlackHole />,
    registryName: "black-hole",
  },
  {
    name: "Dot Globe",
    description:
      "A dotted WebGL globe that slowly turns, popping city pins in as they face you. Drag to spin.",
    component: <DotGlobe />,
    registryName: "dot-globe",
  },
  {
    name: "Prism Ring",
    description:
      "A slowly turning ring of image and video cards with a prism pass that splits moving edges into spectral streaks. Drag to spin it.",
    component: <PrismRing />,
    registryName: "prism-ring",
  },
  {
    name: "Prism Field",
    description:
      "A still field of iridescent cubes in a prism gradient; click anywhere and they flip a full 360° in a staggered ripple from the click.",
    component: <CubeField />,
    registryName: "cube-field",
  },
  {
    name: "Neon Harbor",
    description:
      "A pixel-art island city at sunset: neon towers flicker, helicopters sweep searchlights, cars loop the road with headlights, people stroll and boats trail wakes.",
    component: <NeonHarbor />,
    registryName: "neon-harbor",
  },
  {
    name: "Skyhold Isles",
    description: "Build a floating village, train a squad and raid rival islands in 3D.",
    component: (
      <div className="absolute inset-0 bg-gradient-to-b from-[#459ce9] to-[#284f83] pt-11 pb-12">
        <SkyholdIsles />
      </div>
    ),
    registryName: "skyhold-isles",
    cardClassName: "aspect-[3/5] sm:col-span-2 sm:aspect-[5/4] lg:aspect-[16/10]",
  },
  {
    name: "Flight Globe",
    description:
      "A dotted night globe with an orange and blue rim: flight arcs sweep between country pins that pulse on arrival, and labels fade in as they turn toward you. Drag to spin.",
    component: <FlightGlobe />,
    registryName: "flight-globe",
  },
  {
    name: "Particle Wordmark",
    description:
      "A wordmark printed as a grid of dots that fly in and spring into the letters, then scatter from the cursor and drift back.",
    component: <ParticleWordmark />,
    registryName: "particle-wordmark",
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
          className={item.cardClassName ?? "aspect-video sm:col-span-2"}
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
