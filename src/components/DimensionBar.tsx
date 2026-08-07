import type { ScoredDimension } from "@/lib/types";

function barColor(score: number): string {
  if (score >= 80) return "bg-brand-600";
  if (score >= 60) return "bg-emerald-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

export function DimensionBar({ dimension }: { dimension: ScoredDimension }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-700">
          {dimension.label}
          <span className="ml-1 text-xs font-normal text-slate-400">({dimension.weight} %)</span>
        </span>
        <span className="tabular-nums font-semibold text-slate-800">{dimension.score}</span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${barColor(dimension.score)}`}
          style={{ width: `${dimension.score}%` }}
        />
      </div>
      <p className="field-hint">{dimension.detail}</p>
    </div>
  );
}
