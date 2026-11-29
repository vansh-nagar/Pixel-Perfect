import ApplePhoneRing from "./apple-phone-ring";

// Local study page: the model lives in gitignored public/_study and the playground
// is dev-only, so Apple's assets never ship.
const Page = () => {
  return (
    <div className="h-dvh w-full pt-14">
      <ApplePhoneRing />
    </div>
  );
};

export default Page;
