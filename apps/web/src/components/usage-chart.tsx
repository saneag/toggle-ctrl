import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "./ui/chart.js";
import type { ChartConfig } from "./ui/chart.types.js";
import type { UsageChartProps } from "./usage.types.js";

const lineColors = ["#1a7a6a", "#d97706", "#4f46e5", "#e11d48", "#0284c7", "#7c3aed"];

const dayFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function UsageChart({ report, days, environments }: UsageChartProps) {
  const config: ChartConfig = {};
  environments.forEach((environment, index) => {
    config[environment.id] = {
      label: environment.name,
      color: lineColors[index % lineColors.length],
    };
  });
  const data = days.map((day) => {
    const row: Record<string, string | number> = {
      date: dayFormatter.format(new Date(`${day}T00:00:00Z`)),
    };
    for (const environment of environments) {
      row[environment.id] = report.items
        .filter((item) => item.date === day && item.environmentId === environment.id)
        .reduce((sum, item) => sum + item.requests, 0);
    }
    return row;
  });

  return (
    <ChartContainer className="aspect-auto h-64 w-full" config={config}>
      <LineChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="date" interval="preserveStartEnd" tickLine={false} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={44} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {environments.map((environment) => (
          <Line
            dataKey={environment.id}
            dot={false}
            key={environment.id}
            stroke={`var(--color-${environment.id})`}
            strokeWidth={2}
            type="monotone"
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
