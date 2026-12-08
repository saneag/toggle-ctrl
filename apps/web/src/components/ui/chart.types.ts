import type { ComponentProps, ReactNode } from "react";

import type { ResponsiveContainer } from "recharts";

export type ChartConfig = Record<string, { label?: ReactNode; color?: string }>;

export type ChartContainerProps = ComponentProps<"div"> & {
  config: ChartConfig;
  children: ComponentProps<typeof ResponsiveContainer>["children"];
};

export type ChartTooltipPayloadItem = {
  dataKey?: string | number;
  value?: number | string;
};

export type ChartTooltipContentProps = {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: ReactNode;
};
