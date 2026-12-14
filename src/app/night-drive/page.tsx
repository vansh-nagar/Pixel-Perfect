import NightDrive from "registry/new-york/random/night-drive";
import { generatePageMetadata } from "@/lib/seo/metadata";

export const metadata = generatePageMetadata({
  title: "Night Drive",
  description:
    "Take the wheel of a classic Porsche 911 on a lantern-lit street.",
  path: "/night-drive",
});

export default function NightDrivePage() {
  return (
    <main id="night-drive-page" className="h-dvh w-full bg-black">
      <NightDrive assets="/playground/night-drive" />
    </main>
  );
}
