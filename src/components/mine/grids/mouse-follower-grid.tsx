"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { GhostCursor } from "./_shared/ghost-cursor";
import { useRef } from "react";
import BendMouseFollower from "../../../../registry/new-york/mouse-follower/bend-mouse-follower";
import BendButtonFollower from "../../../../registry/new-york/mouse-follower/bend-button-follower";
import DitherCursorTrail from "../../../../registry/new-york/mouse-follower/dither-cursor-trail";
import PixelDisplaceField from "../../../../registry/new-york/mouse-follower/pixel-displace-field";
import PixelCursorTrail from "../../../../registry/new-york/mouse-follower/pixel-cursor-trail";
import MotionTrailClassic from "../../../../registry/new-york/mouse-follower/motion-trail-classic";
import TypeLensFollower from "../../../../registry/new-york/mouse-follower/type-lens-follower";
import InkTrailReveal from "../../../../registry/new-york/mouse-follower/ink-trail-reveal";
import FluidSmear from "../../../../registry/new-york/mouse-follower/fluid-smear";
import DiamondLabelCursor from "../../../../registry/new-york/mouse-follower/diamond-label-cursor";
import SnapRingCursor from "../../../../registry/new-york/mouse-follower/snap-ring-cursor";
import KiteTailCursor from "../../../../registry/new-york/mouse-follower/kite-tail-cursor";
import { useInfiniteItems } from "@/hooks/use-infinite-items";

export const MouseFollowerArr = [
  {
    name: "Diamond Label Cursor",
    description:
      "A rounded diamond trails the cursor and tilts with speed; over a project it unrotates into a pill and scrambles in a label.",
    component: <DiamondLabelCursor />,
    registryName: "diamond-label-cursor",
  },
  {
    name: "Snap Ring Cursor",
    description:
      "A springy ring stretches along its velocity and snaps around each nav word, hugging its outline.",
    component: <SnapRingCursor />,
    registryName: "snap-ring-cursor",
  },
  {
    name: "Kite Tail Cursor",
    description:
      "A tail of diamonds whips after the cursor, each one turning to face its direction of travel.",
    component: <KiteTailCursor />,
    registryName: "kite-tail-cursor",
  },
  {
    name: "Pixel Displace Field",
    description:
      "A pixelated pink-and-violet galaxy of grid-locked squares that scatter away from the cursor and spring back.",
    component: <PixelDisplaceField />,
    registryName: "pixel-displace-field",
  },
  {
    name: "Bend Follower",
    description:
      "A frame smoothly chases the cursor and warps with an air-friction bend on a WebGL plane.",
    component: <BendMouseFollower />,
    registryName: "bend-mouse-follower",
  },
  {
    name: "Bend Button",
    description:
      "A rounded button that smoothly follows the cursor and leans with its motion for an air-friction feel.",
    component: <BendButtonFollower />,
    registryName: "bend-button-follower",
  },
  {
    name: "Pixel Cursor Trail",
    description:
      "Hovered grid cells flash and fade behind the cursor for a pixelated trail.",
    component: <PixelCursorTrail />,
    registryName: "pixel-cursor-trail",
  },
  {
    name: "Motion Trail · Classic",
    description:
      "Images appear at the cursor, glide to it, then scale and fade out. (GSAP)",
    component: <MotionTrailClassic />,
    registryName: "motion-trail-classic",
  },
  {
    name: "Dither Cursor Trail",
    description:
      "A pale blue pixel cloud follows the pointer and softly fades at rest.",
    component: (
      <DitherCursorTrail color="#6366f1" opacity={1} radius={0.075} />
    ),
    registryName: "dither-cursor-trail",
  },
  {
    name: "Type Lens Follower",
    description:
      "A tilting square of photos chases the cursor while the headline's letters thin or thicken as it passes.",
    component: <TypeLensFollower />,
    registryName: "type-lens-follower",
  },
  {
    name: "Ink Trail Reveal",
    description:
      "The cursor drags a fluid ink trail across a giant wordmark, and the letters it crosses flip to a photo.",
    component: <InkTrailReveal />,
    registryName: "ink-trail-reveal",
  },
  {
    name: "Fluid Smear",
    description:
      "The cursor pushes an invisible fluid across a photo, smearing it along the stroke with a faint spectral fringe on fast swipes.",
    component: <FluidSmear />,
    registryName: "fluid-smear",
  },
];

const MouseFollower = () => {
  const { visible, sentinelRef, hasMore } = useInfiniteItems(
    MouseFollowerArr,
    4,
  );

  const gridRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={gridRef}>
      <GhostCursor containerRef={gridRef} />
      <GridShell
        footer={
          hasMore && <div ref={sentinelRef} aria-hidden className="h-px" />
        }
      >
        {visible.map((item) => (
          <GridCard
            key={item.registryName}
            name={item.name}
            description={item.description}
            registryName={item.registryName}
            className="max-h-[90vh]"
            fill
          >
            {item.component}
          </GridCard>
        ))}
      </GridShell>
    </div>
  );
};

export default MouseFollower;
