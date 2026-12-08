import * as React from "react";

import { cn } from "cn";
import * as RechartsPrimitive from "recharts";

import type { ChartConfig, ChartContainerProps, ChartTooltipContentProps } from "./chart.types.js";

const ChartContext = React.createContext<ChartConfig | null>(null);

function useChartConfig(): ChartConfig {
  const config = React.useContext(ChartContext);
  if (!config) throw new Error("Chart components must be used inside a ChartContainer");
  return config;
}

// Each series color is exposed as --color-<key> so chart parts can use it with var().
function ChartContainer({ config, className, style, children, ...props }: ChartContainerProps) {
  const colors = Object.fromEntries(
    Object.entries(config)
      .filter(([, item]) => item.color)
      .map(([key, item]) => [`--color-${key}`, item.color]),
  );

  return (
    <ChartContext.Provider value={config}>
      <div
        className={cn(
          "[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line]:stroke-border/60 flex aspect-video justify-center text-xs",
          className,
        )}
        data-slot="chart"
        style={{ ...colors, ...style }}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

function ChartTooltipContent({ active, payload, label }: ChartTooltipContentProps) {
  const config = useChartConfig();
  if (!active || !payload?.length) return null;

  return (
    <div className="border-border bg-card grid min-w-32 gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl">
      <p className="font-medium">{label}</p>
      {payload.map((item) => {
        const key = String(item.dataKey);
        return (
          <div className="flex items-center justify-between gap-4" key={key}>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: `var(--color-${key})` }}
              />
              {config[key]?.label ?? key}
            </span>
            <span className="font-mono font-medium">{Number(item.value).toLocaleString()}</span>
          </div>
        );
      })}
    </div>
  );
}

function ChartLegendContent() {
  const config = useChartConfig();

  return (
    <ul className="flex flex-wrap items-center justify-center gap-4 pt-3 text-xs">
      {Object.entries(config).map(([key, item]) => (
        <li className="flex items-center gap-1.5" key={key}>
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: `var(--color-${key})` }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

const ChartTooltip = RechartsPrimitive.Tooltip;
const ChartLegend = RechartsPrimitive.Legend;

export { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent };
