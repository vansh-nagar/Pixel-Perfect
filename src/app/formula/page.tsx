import { generatePageMetadata } from "@/lib/seo/metadata";
import Slipstream from "registry/new-york/random/slipstream/slipstream";

export const metadata = generatePageMetadata({
  title: "Slipstream — Pixel Formula Racing",
  description:
    "Race seven rivals over three laps of a sunset circuit from a Formula cockpit.",
  path: "/formula",
});

export default function FormulaPage() {
  return (
    <main>
      <Slipstream backHref="/blocks/random#slipstream" />
    </main>
  );
}
