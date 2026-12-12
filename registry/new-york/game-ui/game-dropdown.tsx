"use client";

import * as Select from "@radix-ui/react-select";
import { useState, type ComponentPropsWithRef } from "react";
import { GameIcon, type GameIconName } from "./game-icons";
import { gamePanelStyle } from "./game-button";

type GameDropdownProps = ComponentPropsWithRef<typeof Select.Root> & {
  placeholder?: string;
  triggerProps?: ComponentPropsWithRef<typeof Select.Trigger>;
};

/** Game dropdown with illustrated options and keyboard navigation. */
export function GameDropdown({
  children,
  placeholder,
  triggerProps,
  onOpenChange,
  ...props
}: GameDropdownProps) {
  const [portalContainer, setPortalContainer] = useState<Element | null>(null);

  return (
    <Select.Root
      {...props}
      onOpenChange={(open) => {
        if (open) setPortalContainer(document.fullscreenElement);
        onOpenChange?.(open);
      }}
    >
      <Select.Trigger
        {...triggerProps}
        className={`group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-sm font-bold outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#21324c] data-[state=open]:ring-1 data-[state=open]:ring-[#78b9ef] disabled:cursor-default disabled:opacity-50 ${triggerProps?.className ?? ""}`}
        style={{ ...gamePanelStyle, borderRadius: 12, ...triggerProps?.style }}
      >
        <Select.Value
          className="min-w-0 flex-1 truncate"
          placeholder={placeholder}
        />
        <Select.Icon asChild>
          <GameIcon
            name="chevron"
            size={17}
            className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={portalContainer}>
        <Select.Content
          position="popper"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-[60] max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) overflow-hidden"
          style={{
            ...gamePanelStyle,
            borderRadius: 13,
            boxShadow:
              "inset 0 2px #82a8d343, 0 4px #111a2b, 0 12px 25px #0a142b80",
          }}
        >
          <Select.ScrollUpButton className="grid h-6 place-items-center">
            <GameIcon name="chevron" size={13} className="rotate-180" />
          </Select.ScrollUpButton>
          <Select.Viewport className="p-1.5">{children}</Select.Viewport>
          <Select.ScrollDownButton className="grid h-6 place-items-center">
            <GameIcon name="chevron" size={13} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

type GameDropdownOptionProps = ComponentPropsWithRef<typeof Select.Item> & {
  icon?: GameIconName;
};

export function GameDropdownOption({
  children,
  icon,
  className = "",
  ...props
}: GameDropdownOptionProps) {
  return (
    <Select.Item
      {...props}
      className={`relative flex min-h-10 cursor-pointer select-none items-center rounded-lg border border-transparent py-1.5 pr-9 pl-2 text-sm font-bold outline-none data-[state=checked]:bg-[#ffd67a12] data-[state=checked]:text-[#ffe5a5] data-[highlighted]:border-[#80b8ee80] data-[highlighted]:bg-[#45698f] data-[disabled]:pointer-events-none data-[disabled]:opacity-50 ${className}`}
    >
      <Select.ItemText className="min-w-0">
        <span className="flex min-w-0 items-center gap-2.5">
          {icon && <GameIcon name={icon} size={25} />}
          <span className="truncate">{children}</span>
        </span>
      </Select.ItemText>
      <Select.ItemIndicator className="absolute right-2.5 grid place-items-center">
        <GameIcon name="check" size={17} />
      </Select.ItemIndicator>
    </Select.Item>
  );
}

export default GameDropdown;
