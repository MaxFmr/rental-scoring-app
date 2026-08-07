import type { FlagKind, ScoreFlag } from "@/lib/types";

const KIND_STYLES: Record<FlagKind, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warn: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
};

const KIND_ICON: Record<FlagKind, string> = {
  green: "✓",
  warn: "!",
  red: "✕",
};

export function FlagPill({ flag }: { flag: ScoreFlag }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${KIND_STYLES[flag.kind]}`}
    >
      <span aria-hidden>{KIND_ICON[flag.kind]}</span>
      {flag.label}
    </span>
  );
}
