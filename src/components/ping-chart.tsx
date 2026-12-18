import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDay, formatNum } from "@/lib/dns/format";
import type { DayPoint } from "@/lib/dns/types";

export function PingChart({ series }: { series: DayPoint[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  if (series.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-bg px-4 py-8 text-lg text-muted">
        هنوز ضربانی از اپ اندروید نرسیده. وقتی کاربر وصل شود، پینگ روزهای اخیر اینجا می‌آید.
      </p>
    );
  }

  const data = series.map((point) => ({
    ...point,
    label: formatDay(point.day),
  }));

  return (
    <div className="h-64 w-full" aria-label="نمودار پینگ هفت روز">
      {ready ? (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" />
            <XAxis dataKey="label" stroke="var(--color-muted)" tick={{ fill: "var(--color-muted)", fontSize: 14 }} />
            <YAxis stroke="var(--color-muted)" tick={{ fill: "var(--color-muted)", fontSize: 14 }} />
            <Tooltip
              formatter={(value, name) => [
                formatNum(typeof value === "number" ? value : Number(value)),
                name === "ping" ? "میانگین پینگ" : "تعداد ضربان",
              ]}
              contentStyle={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: 16,
                color: "var(--color-fg)",
              }}
            />
            <Area
              type="monotone"
              dataKey="ping"
              name="ping"
              stroke="var(--color-primary)"
              fill="var(--color-primary)"
              fillOpacity={0.2}
              strokeWidth={3}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="text-lg text-muted">نمودار در حال آماده‌شدن است.</p>
      )}
    </div>
  );
}
