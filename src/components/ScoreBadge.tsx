import type { ScoreTier } from "@/lib/types";

const TIER_STYLES: Record<ScoreTier, string> = {
  excellent: "bg-brand-600 text-white",
  good: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300",
  review: "bg-amber-100 text-amber-800 ring-1 ring-amber-300",
  risky: "bg-rose-100 text-rose-800 ring-1 ring-rose-300",
};

export function ScoreBadge({
  overall,
  tier,
  size = "md",
}: {
  overall: number;
  tier: ScoreTier;
  size?: "md" | "lg";
}) {
  const dims = size === "lg" ? "h-20 w-20 text-2xl" : "h-14 w-14 text-lg";
  return (
    <div
      className={`grid ${dims} shrink-0 place-items-center rounded-full font-bold ${TIER_STYLES[tier]}`}
      aria-label={`Score ${overall} sur 100`}
    >
      {overall}
    </div>
  );
}
