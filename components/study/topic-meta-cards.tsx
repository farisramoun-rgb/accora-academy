import { Star, Clock, HelpCircle, TrendingUp, Calendar, Gauge } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WeightLevel } from "@/types/topic-content";

interface TopicMetaCardsProps {
  examWeight?: WeightLevel;
  learningTimeMinutes?: number;
  difficulty?: string;
  questionsRange?: string;
  tbsChance?: WeightLevel;
  lastUpdated: string;
}

// Uses the theme's own --primary token (not a fixed amber/orange) so the stars and TBS Chance
// label recolor with the active theme — violet on Light/Dark/Midnight, blue on Ocean, green on
// Forest, orange on Sunset — instead of a hardcoded color that clashes on some of them. Full
// opacity on HIGH and MEDIUM (not a faded /70) so the color reads as confidently as the plain
// dark text on the other meta cards, not washed out next to it.
const WEIGHT_COLOR: Record<WeightLevel, string> = {
  HIGH: "text-primary",
  MEDIUM: "text-primary",
  LOW: "text-muted-foreground",
};

function WeightStars({ level }: { level: WeightLevel }) {
  const filled = level === "HIGH" ? 5 : level === "MEDIUM" ? 3 : 1;
  return (
    <div className="flex items-center gap-0.5">
      <div className="flex">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={cn(
              "h-2.5 w-2.5",
              i < filled ? cn(WEIGHT_COLOR[level], "fill-current") : "text-muted"
            )}
          />
        ))}
      </div>
      <span className={cn("text-xs font-medium capitalize", WEIGHT_COLOR[level])}>
        {level.charAt(0) + level.slice(1).toLowerCase()}
      </span>
    </div>
  );
}

export function TopicMetaCards({
  examWeight,
  learningTimeMinutes,
  difficulty,
  questionsRange,
  tbsChance,
  lastUpdated,
}: TopicMetaCardsProps) {
  const cards = [
    examWeight && {
      icon: Star,
      label: "Exam Weight",
      value: <WeightStars level={examWeight} />,
    },
    learningTimeMinutes && {
      icon: Clock,
      label: "Learning Time",
      value: <span className="text-sm font-semibold">{learningTimeMinutes} min</span>,
    },
    difficulty && {
      icon: Gauge,
      label: "Difficulty",
      value: <span className="text-sm font-semibold">{difficulty}</span>,
    },
    questionsRange && {
      icon: HelpCircle,
      label: "Questions",
      value: <span className="text-sm font-semibold">{questionsRange} MCQs</span>,
    },
    tbsChance && {
      icon: TrendingUp,
      label: "TBS Chance",
      value: <span className={cn("text-sm font-semibold capitalize", WEIGHT_COLOR[tbsChance])}>{tbsChance.charAt(0) + tbsChance.slice(1).toLowerCase()}</span>,
    },
    {
      icon: Calendar,
      label: "Last Updated",
      value: <span className="text-sm font-semibold">{lastUpdated}</span>,
    },
  ].filter(Boolean) as { icon: typeof Star; label: string; value: React.ReactNode }[];

  // CMA-style layout: the cards form one full-width row of equal columns (one per
  // card present), each card stacking its icon+label over the value — instead of a
  // fixed 5-column grid that leaves CPA topics (fewer meta fields) half-empty.
  const lgCols: Record<number, string> = {
    1: "lg:grid-cols-1",
    2: "lg:grid-cols-2",
    3: "lg:grid-cols-3",
    4: "lg:grid-cols-4",
    5: "lg:grid-cols-5",
    6: "lg:grid-cols-6",
  };

  return (
    <div className={cn("grid w-full grid-cols-2 gap-3 sm:grid-cols-3", lgCols[cards.length] ?? "lg:grid-cols-3")}>
      {cards.map((card) => (
        <div key={card.label} className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-1.5">
            <card.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">{card.label}</p>
          </div>
          <div className="mt-1">{card.value}</div>
        </div>
      ))}
    </div>
  );
}
