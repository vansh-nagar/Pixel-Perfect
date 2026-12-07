import CoinTiles from "./coin-tiles";

const Page = () => {
  return (
    <div className="grid h-dvh w-full place-items-center bg-neutral-100 p-6 pt-20">
      <div className="h-[300px] w-full max-w-[560px] overflow-hidden rounded-2xl border border-black/5">
        <CoinTiles />
      </div>
    </div>
  );
};

export default Page;
