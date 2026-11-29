"use client";
import { GridCard, GridShell } from "./_shared/grid-card";
import { type ReactNode } from "react";

type TransitionsGridItem = {
  name: string;
  description: string;
  component: ReactNode;
  registryName: string;
};

export const TransitionsGridArr: TransitionsGridItem[] = [];

const TransitionsGrid = () => {
  return (
    <GridShell>
      {TransitionsGridArr.map((item) => (
        <GridCard
          key={item.registryName}
          name={item.name}
          description={item.description}
          registryName={item.registryName}
          className="aspect-video sm:col-span-2"
          fill
        >
          {item.component}
        </GridCard>
      ))}
    </GridShell>
  );
};

export default TransitionsGrid;
