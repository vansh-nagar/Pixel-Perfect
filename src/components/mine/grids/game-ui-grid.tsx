"use client";

import { useId, useState, type ReactNode } from "react";
import { Check, Search, X } from "lucide-react";
import { toast } from "sonner";
import { GridCard, GridShell } from "./_shared/grid-card";
import { GameButton } from "registry/new-york/game-ui/game-button";
import {
  GameIcon,
  gameIconNames,
  type GameIconName,
} from "registry/new-york/game-ui/game-icons";
import {
  GameDropdown,
  GameDropdownOption,
} from "registry/new-york/game-ui/game-dropdown";
import { GameResource } from "registry/new-york/game-ui/game-resource";
import { GameProgress } from "registry/new-york/game-ui/game-progress";
import { GameInventory } from "registry/new-york/game-ui/game-inventory";
import { GameSettings } from "registry/new-york/game-ui/game-settings";
import { GameQuest } from "registry/new-york/game-ui/game-quest";
import { GamePlayer } from "registry/new-york/game-ui/game-player";

const stage =
  "bg-[radial-gradient(ellipse_at_50%_35%,#334966_0%,#1c2b43_65%,#172338_100%)]";
const filters = [
  "All components",
  "Buttons",
  "Controls",
  "HUD",
  "Icons",
] as const;
type Filter = (typeof filters)[number];

function DemoCard({
  name,
  description,
  registryName,
  children,
}: {
  name: string;
  description: string;
  registryName: string;
  children: ReactNode;
}) {
  return (
    <GridCard
      name={name}
      description={description}
      registryName={registryName}
      bare
      className={`aspect-auto min-h-[330px] ${stage}`}
      contentClassName="px-5 py-16 sm:px-7"
    >
      {children}
    </GridCard>
  );
}

function ButtonDemo() {
  const [battles, setBattles] = useState(0);
  return (
    <div className="flex w-full max-w-[340px] flex-col items-center gap-5">
      <GameButton
        color="gold"
        size="lg"
        onClick={() => {
          setBattles((value) => value + 1);
          toast.success("Your squad is ready for battle!");
        }}
      >
        <GameIcon name="swords" size={44} />
        Battle
      </GameButton>
      <div className="flex flex-wrap justify-center gap-3">
        <GameButton
          size="sm"
          color="blue"
          onClick={() => toast.success("Army assembled.")}
        >
          <GameIcon name="knight" size={27} />
          Army
        </GameButton>
        <GameButton
          size="sm"
          color="green"
          onClick={() => toast.success("New building added to your village.")}
        >
          <GameIcon name="hammer" size={27} />
          Build
        </GameButton>
        <GameButton
          size="sm"
          color="purple"
          onClick={() => toast.success("Magic spell equipped.")}
        >
          <GameIcon name="sparkle" size={25} />
          Magic
        </GameButton>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {(["settings", "mail", "chest", "map"] as const).map((name) => (
          <GameButton
            key={name}
            size="icon"
            aria-label={name}
            onClick={() =>
              toast.success(`${name[0].toUpperCase()}${name.slice(1)} opened`)
            }
          >
            <GameIcon name={name} size={33} />
          </GameButton>
        ))}
      </div>
      <span className="text-[10px] text-[#afc0d9]" aria-live="polite">
        {battles
          ? `${battles} ${battles === 1 ? "battle" : "battles"} started`
          : ""}
      </span>
    </div>
  );
}

const dropdowns = [
  {
    label: "Game mode",
    options: [
      ["Classic adventure", "map"],
      ["Arena battle", "swords"],
      ["Creative sandbox", "hammer"],
      ["Survival", "fire"],
    ],
  },
  {
    label: "Choose your world",
    options: [
      ["Enchanted forest", "leaf"],
      ["Crystal caverns", "gem"],
      ["Floating islands", "flag"],
      ["Desert kingdom", "crown"],
    ],
  },
] as const;

function DropdownDemo() {
  const id = useId();

  return (
    <div className="w-full max-w-[290px] space-y-5">
      {dropdowns.map(({ label, options }, index) => {
        const triggerId = `${id}-${index}`;
        return (
          <div key={label} className="space-y-2">
            <label
              htmlFor={triggerId}
              className="block text-xs font-semibold text-[#b6c6de]"
            >
              {label}
            </label>
            <GameDropdown
              defaultValue={options[0][0]}
              triggerProps={{ id: triggerId }}
            >
              {options.map(([name, icon]) => (
                <GameDropdownOption key={name} value={name} icon={icon}>
                  {name}
                </GameDropdownOption>
              ))}
            </GameDropdown>
          </div>
        );
      })}
    </div>
  );
}

function ResourceDemo() {
  const [resources, setResources] = useState([2450, 1280, 75]);
  return (
    <div className="grid w-full max-w-[245px] gap-5 pl-3">
      {(["coin", "elixir", "gem"] as const).map((icon, index) => (
        <GameResource
          key={icon}
          icon={icon}
          label={["Gold", "Elixir", "Gems"][index]}
          value={resources[index]}
          onAdd={() =>
            setResources((values) =>
              values.map((value, i) =>
                i === index ? value + [100, 50, 5][i] : value,
              ),
            )
          }
        />
      ))}
    </div>
  );
}

function ProgressDemo() {
  const [health, setHealth] = useState(75);
  return (
    <div className="w-full max-w-[300px] space-y-4">
      <GameProgress label="Health" value={health} color="red" icon="heart" />
      <GameProgress label="Mana" value={60} color="purple" icon="elixir" />
      <GameProgress
        label="Experience"
        value={840}
        max={1200}
        color="blue"
        icon="star"
      />
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <GameButton
          size="sm"
          color="red"
          disabled={health === 0}
          onClick={() => setHealth((value) => Math.max(0, value - 25))}
        >
          Take damage
        </GameButton>
        <GameButton
          size="sm"
          color="green"
          disabled={health === 100}
          onClick={() => setHealth((value) => Math.min(100, value + 25))}
        >
          Heal +25
        </GameButton>
      </div>
    </div>
  );
}

const inventoryItems: {
  icon?: GameIconName;
  label: string;
  rarity?: "gold" | "purple" | "green" | "blue";
  count?: number;
}[] = [
  { icon: "sword", label: "Knight's blade", rarity: "gold" },
  { icon: "shield", label: "Royal shield", rarity: "blue" },
  { icon: "potion", label: "Healing potion", rarity: "purple", count: 12 },
  { icon: "bow", label: "Forest bow", rarity: "green" },
  { icon: "ring", label: "Crystal ring", rarity: "purple" },
  { icon: "key", label: "Golden key", rarity: "gold", count: 3 },
  { icon: "wood", label: "Oak wood", rarity: "green", count: 64 },
  { label: "Empty slot" },
];

function InventoryDemo() {
  const [selected, setSelected] = useState(0);
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="grid grid-cols-3 gap-2 min-[460px]:grid-cols-4">
        {inventoryItems.map((item, index) => (
          <GameInventory
            key={item.label}
            {...item}
            selected={index === selected}
            onClick={() => setSelected(index)}
          />
        ))}
      </div>
      <p
        className="flex items-center gap-2 text-xs font-bold text-[#f0d48e]"
        aria-live="polite"
      >
        <span className="size-1.5 rounded-full bg-[#f0d48e]" />
        {inventoryItems[selected].label}
        <span className="font-normal text-[#95abc8]">selected</span>
      </p>
    </div>
  );
}

function QuestDemo() {
  const [claimed, setClaimed] = useState(false);
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <GameQuest
        claimed={claimed}
        onClaim={() => {
          setClaimed(true);
          toast.success("Quest complete! +250 gold added.");
        }}
      />
      {claimed && (
        <button
          type="button"
          className="cursor-pointer text-[11px] text-[#c2d0e5] underline underline-offset-4"
          onClick={() => setClaimed(false)}
        >
          Reset demo
        </button>
      )}
    </div>
  );
}

function IconLibrary() {
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState<GameIconName | null>(null);
  const icons = gameIconNames.filter((name) =>
    name.includes(search.trim().toLowerCase()),
  );
  async function copyIcon(name: GameIconName) {
    try {
      await navigator.clipboard.writeText(
        `<GameIcon name="${name}" size={40} />`,
      );
      setCopied(name);
      toast.success(`${name} icon JSX copied`);
    } catch {
      toast.error(
        "Could not access the clipboard. Try the Copy menu for the source.",
      );
    }
  }
  return (
    <GridCard
      registryName="game-icons"
      name="Adventure icon library"
      description="49 illustrated SVG icons · click an icon to copy its JSX"
      bare
      className={`col-span-full aspect-auto ${stage}`}
      contentClassName="flex-col items-stretch px-5 pt-16 pb-20 sm:px-8"
    >
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#fff1cc]">
            Game icons
          </h2>
        </div>
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute top-3 left-3 text-[#8fa6c6]"
          />
          <input
            aria-label="Search game icons"
            placeholder="Search icons…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-9 w-full rounded-lg border border-[#516687] bg-[#14243d] pr-9 pl-9 text-xs text-white outline-none placeholder:text-[#8fa6c6] focus:border-[#b9d8ff] sm:w-[200px]"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear icon search"
              className="absolute top-0 right-0 flex size-9 cursor-pointer items-center justify-center text-[#b2c4de]"
              onClick={() => setSearch("")}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 min-[420px]:grid-cols-4 lg:grid-cols-7 xl:grid-cols-9">
        {icons.map((name) => (
          <button
            type="button"
            key={name}
            aria-label={`Copy ${name} icon`}
            onClick={() => copyIcon(name)}
            className="group/icon relative flex min-h-[91px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-[#5e769a35] bg-[#8aaedf08] transition-[background-color,border-color] hover:border-[#a8c9f880] hover:bg-[#8aaedf18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200"
          >
            <GameIcon name={name} size={39} />
            <span className="text-[10px] text-[#afc2de]">{name}</span>
            {copied === name && (
              <Check
                size={12}
                className="absolute top-1.5 right-1.5 text-[#bde978]"
              />
            )}
          </button>
        ))}
      </div>
      {icons.length === 0 && (
        <p className="py-10 text-center text-sm text-[#c5d4e8]">
          No icons found. Try “sword”, “coin”, or “heart”.
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8fa7c8]">
        <span aria-live="polite">
          {icons.length} of {gameIconNames.length} icons
        </span>
        <code className="rounded-md bg-[#14243d] px-2 py-1 text-[#c0d5ee]">
          {'<GameIcon name="knight" size={40} />'}
        </code>
      </div>
    </GridCard>
  );
}

export default function GameUiGrid() {
  const [filter, setFilter] = useState<Filter>("All components");
  const show = (category: Filter) =>
    filter === "All components" || filter === category;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed pb-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Game UI</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Buttons, controls, HUDs, and 49 illustrated icons.
          </p>
        </div>
      </div>
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter game components"
      >
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
            className={`cursor-pointer rounded-md border px-3 py-1.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${filter === item ? "border-foreground bg-foreground text-background" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"}`}
          >
            {item}
          </button>
        ))}
      </div>
      <GridShell className="sm:grid-cols-1 xl:grid-cols-2">
        {show("Buttons") && (
          <DemoCard
            name="Adventure buttons"
            description="Five colors, three sizes & icon buttons"
            registryName="game-button"
          >
            <ButtonDemo />
          </DemoCard>
        )}
        {show("Controls") && (
          <DemoCard
            name="Game dropdown"
            description="Illustrated options with keyboard navigation"
            registryName="game-dropdown"
          >
            <DropdownDemo />
          </DemoCard>
        )}
        {show("HUD") && (
          <DemoCard
            name="Resource counters"
            description="Gold, elixir & gems · tap + to collect"
            registryName="game-resource"
          >
            <ResourceDemo />
          </DemoCard>
        )}
        {show("HUD") && (
          <DemoCard
            name="Health & progress"
            description="Health, mana & XP with interactive healing"
            registryName="game-progress"
          >
            <ProgressDemo />
          </DemoCard>
        )}
        {show("HUD") && (
          <DemoCard
            name="Inventory slots"
            description="Rarity colors, item stacks & selection"
            registryName="game-inventory"
          >
            <InventoryDemo />
          </DemoCard>
        )}
        {show("Controls") && (
          <DemoCard
            name="Settings panel"
            description="Independent switches & volume control"
            registryName="game-settings"
          >
            <GameSettings />
          </DemoCard>
        )}
        {show("HUD") && (
          <DemoCard
            name="Quest & rewards"
            description="Track progress and claim your gold"
            registryName="game-quest"
          >
            <QuestDemo />
          </DemoCard>
        )}
        {show("HUD") && (
          <DemoCard
            name="Player profile"
            description="Avatar, level badge, trophies & experience"
            registryName="game-player"
          >
            <div className="flex w-full flex-col items-center gap-6">
              <GamePlayer />
              <div className="flex items-center gap-3 rounded-full border border-[#627b9e50] bg-[#14213a70] px-3 py-2 text-xs leading-4 whitespace-nowrap">
                <span className="flex items-center gap-1.5 font-bold text-[#eed495]">
                  <GameIcon name="crown" size={22} />
                  Gold league
                </span>
                <span className="text-[#9db3d1]">Season 4</span>
              </div>
            </div>
          </DemoCard>
        )}
        {show("Icons") && <IconLibrary />}
      </GridShell>
    </div>
  );
}
