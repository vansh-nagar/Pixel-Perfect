import MediaViewer, { type MediaItem } from "./media-viewer";

const SLIDES: MediaItem[] = [
  {
    title: "Petal",
    label: "Shader",
    href: "https://pixel-perfect-01.vercel.app",
    look: { seed: 3.1, scale: 1.25, lines: 300, warm: 0.2, prism: 1, speed: 0.55 },
  },
  {
    title: "Silk",
    label: "Shader",
    href: "https://pixel-perfect-01.vercel.app",
    look: { seed: 11.7, scale: 0.95, lines: 360, warm: 0.35, prism: 0.8, speed: 0.45 },
  },
  {
    title: "Ink",
    label: "Shader",
    href: "https://pixel-perfect-01.vercel.app",
    look: { seed: 27.4, scale: 1.6, lines: 260, warm: 0, prism: 1.15, speed: 0.6 },
  },
  {
    title: "Paper",
    label: "Shader",
    href: "https://pixel-perfect-01.vercel.app",
    look: { seed: 42.9, scale: 1.1, lines: 420, warm: 0.6, prism: 0.6, speed: 0.4 },
  },
  {
    title: "Prism",
    label: "Shader",
    href: "https://pixel-perfect-01.vercel.app",
    look: { seed: 7.6, scale: 1.35, lines: 330, warm: 0.3, prism: 1.4, speed: 0.5 },
  },
];

const Page = () => {
  return (
    <div className="grid min-h-dvh w-full place-items-center p-6">
      <MediaViewer items={SLIDES} />
    </div>
  );
};

export default Page;
