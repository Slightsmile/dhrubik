"use client";

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortName } from "@/lib/api";
import type { BreakdownRow } from "@/lib/types";

export const MOSS = "#0f7b4d";
export const AMBER = "#a3640f";
export const CHERRY = "#c0122f";
export const LINE = "#e1e4de";

function accuracyColor(accuracy: number) {
  if (accuracy >= 70) return MOSS;
  if (accuracy >= 45) return AMBER;
  return CHERRY;
}

const tooltipStyle = { borderRadius: 12, border: `1px solid ${LINE}`, fontSize: 13, fontFamily: "inherit" };

/** Horizontal accuracy bars per subject (0–100%). */
export function AccuracyChart({ rows }: { rows: BreakdownRow[] }) {
  const data = rows.map((r) => ({ ...r, short: shortName(r.name) }));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 18, bottom: 0, left: 0 }}>
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 12 }} tickLine={false} axisLine={{ stroke: LINE }} />
          <YAxis type="category" dataKey="short" width={92} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: "rgba(13,18,16,0.04)" }}
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value}%`, "Accuracy"]}
            labelFormatter={(_, payload) => payload?.[0]?.payload.name ?? ""}
          />
          <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} barSize={16}>
            {data.map((r) => (
              <Cell key={r.id} fill={accuracyColor(r.accuracy)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Correct / incorrect / unanswered share of the paper. */
export function OutcomeDonut({ correct, incorrect, unanswered }: { correct: number; incorrect: number; unanswered: number }) {
  const data = [
    { name: "Correct", value: correct, color: MOSS },
    { name: "Incorrect", value: incorrect, color: CHERRY },
    { name: "Unanswered", value: unanswered, color: LINE },
  ].filter((d) => d.value > 0);

  if (data.length === 0) return null;
  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="92%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none">
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
