"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSchoolDate } from "@/lib/dates";
import type { AttendancePoint } from "@/lib/admin-dashboard-data";

const chartConfig = {
  rate: { label: "Attendance rate", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function AttendanceChart({ data }: { data: AttendancePoint[] }) {
  const lastDate = data.at(-1)?.date;
  return <Card><CardHeader><CardTitle className="text-base">Attendance rate <span className="ml-2 text-sm font-normal text-muted-foreground">Last 14 days</span></CardTitle></CardHeader><CardContent>
    <ChartContainer className="min-h-[220px] w-full" config={chartConfig} role="img" aria-label={lastDate ? `Attendance rate over the last 14 days, ending ${formatSchoolDate(lastDate, { dateStyle: "medium" })}` : "Attendance rate over the last 14 days"}>
      <LineChart accessibilityLayer data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={25} tickFormatter={(value: string) => formatSchoolDate(value, { month: "short", day: "numeric" })} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tickFormatter={(value: number) => `${value}%`} width={42} />
        <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => formatSchoolDate(String(value), { dateStyle: "medium" })} formatter={(value) => `${value}%`} />} />
        <Line dataKey="rate" type="monotone" stroke="var(--color-rate)" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ChartContainer>
  </CardContent></Card>;
}
