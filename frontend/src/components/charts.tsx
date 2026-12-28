"use client";

import { useSyncExternalStore } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

function useChartMotion() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/** Horizontal accuracy bars per subject (0–100%). */
export function AccuracyChart({ rows }: { rows: BreakdownRow[] }) {
  const animate = useChartMotion();
  const data = rows.map((r) => ({ ...r, short: shortName(r.name) }));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 18, bottom: 0, left: 0 }}>
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 12 }} tickLine={false} axisLine={{ stroke: LINE }} />
          <YAxis type="category" dataKey="short" width={112} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: "rgba(13,18,16,0.04)" }}
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value}%`, "Accuracy"]}
            labelFormatter={(_, payload) => payload?.[0]?.payload.name ?? ""}
          />
          <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} barSize={16} isAnimationActive={animate} animationDuration={650}>
            {data.map((r) => (
              <Cell key={r.id} fill={accuracyColor(r.accuracy)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Correct / incorrect / unanswered share of the paper. Handles 0/1-slice cases without drawing a partial arc. */
export function OutcomeDonut({ correct, incorrect, unanswered }: { correct: number; incorrect: number; unanswered: number }) {
  const animate = useChartMotion();
  const data = [
    { name: "Correct", value: correct, color: MOSS },
    { name: "Incorrect", value: incorrect, color: CHERRY },
    { name: "Unanswered", value: unanswered, color: LINE },
  ].filter((d) => d.value > 0);
  const total = correct + incorrect + unanswered;

  if (total === 0 || data.length <= 1) {
    const color = data.length === 1 ? data[0].color : LINE;
    return (
      <div className="flex h-44 w-full items-center justify-center">
        <svg viewBox="0 0 120 120" className="h-36 w-36" role="img" aria-label={data.length === 1 ? `100% ${data[0].name}` : "No answers"}>
          <circle cx="60" cy="60" r="46" fill="none" stroke={color} strokeWidth="14" />
          <text x="60" y="65" textAnchor="middle" className="fill-ink text-[15px] font-bold">
            100%
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="92%"
            paddingAngle={2}
            minAngle={2}
            startAngle={90}
            endAngle={450}
            isAnimationActive={animate}
            animationDuration={550}
            stroke="none"
          >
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

/** Score percentage across the user's submitted attempts, oldest first. */
export function ScoreTrendChart({ points }: { points: { label: string; percentage: number }[] }) {
  const animate = useChartMotion();
  if (points.length === 0) return null;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 18, bottom: 0, left: -12 }}>
          <CartesianGrid stroke={LINE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ stroke: LINE }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toFixed(1)}%`, "Score"]} />
          <Line type="monotone" dataKey="percentage" stroke={MOSS} strokeWidth={2.5} dot={{ r: 3, fill: MOSS }} activeDot={{ r: 5 }} isAnimationActive={animate} animationDuration={650} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
