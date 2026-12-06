"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowUpDown } from "lucide-react";

export interface RecentAttemptRow {
  id: string;
  examId: string;
  examTitle: string;
  score: number;
  passed: boolean;
  timeTaken: number | null;
  completedAt: string;
}

type SortKey = "score" | "timeTaken" | "completedAt";

interface RecentExamsTableProps {
  attempts: RecentAttemptRow[];
}

function SortButton({
  label,
  k,
  onSort,
}: {
  label: string;
  k: SortKey;
  onSort: (key: SortKey) => void;
}) {
  return (
    <button onClick={() => onSort(k)} className="flex items-center gap-1">
      {label}
      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
    </button>
  );
}

export function RecentExamsTable({ attempts }: RecentExamsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("completedAt");
  const [sortDesc, setSortDesc] = useState(true);

  const sorted = useMemo(() => {
    const copy = [...attempts];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortKey === "score") diff = a.score - b.score;
      else if (sortKey === "timeTaken") diff = (a.timeTaken ?? 0) - (b.timeTaken ?? 0);
      else diff = new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime();
      return sortDesc ? -diff : diff;
    });
    return copy;
  }, [attempts, sortKey, sortDesc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  if (attempts.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No exams taken yet.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Exam Name</TableHead>
          <TableHead>
            <SortButton label="Score" k="score" onSort={toggleSort} />
          </TableHead>
          <TableHead>
            <SortButton label="Time" k="timeTaken" onSort={toggleSort} />
          </TableHead>
          <TableHead>Accuracy</TableHead>
          <TableHead>
            <SortButton label="Date" k="completedAt" onSort={toggleSort} />
          </TableHead>
          <TableHead>Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="font-medium">{a.examTitle}</TableCell>
            <TableCell>
              <Badge variant={a.passed ? "default" : "destructive"}>{Math.round(a.score)}%</Badge>
            </TableCell>
            <TableCell>{a.timeTaken ? `${Math.round(a.timeTaken / 60)}m` : "—"}</TableCell>
            <TableCell>{Math.round(a.score)}%</TableCell>
            <TableCell className="text-muted-foreground">
              {new Date(a.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </TableCell>
            <TableCell>
              <Button asChild size="sm" variant="outline">
                <Link href={`/exams/${a.examId}/results?attemptId=${a.id}`}>Review</Link>
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
