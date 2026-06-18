import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  const tone =
    score >= 85
      ? "border-[--color-success] text-[--color-success]"
      : score >= 70
        ? "border-[--color-warning] text-[--color-warning]"
        : "border-[--color-danger] text-[--color-danger]";
  return (
    <Badge className={cn("tabular-nums", tone, className)}>{score.toFixed(1)}</Badge>
  );
}
