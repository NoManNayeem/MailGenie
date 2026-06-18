"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScoreBadge } from "@/components/score-badge";
import type { ModelAverages } from "@/lib/types";

export function Leaderboard({
  averages,
}: {
  averages: Record<string, ModelAverages>;
}) {
  const rows = Object.entries(averages).sort(
    (a, b) => b[1].Overall - a[1].Overall,
  );

  const chartData = rows.map(([model, s]) => ({
    model: model.split(":").pop() ?? model,
    FFS: s.FFS,
    TAS: s.TAS,
    PCS: s.PCS,
    DQS: s.DQS,
  }));

  return (
    <Card className="lift">
      <CardHeader>
        <CardTitle>Leaderboard</CardTitle>
        <CardDescription>
          Average scores across all scenarios. Overall = 0.40·FFS + 0.30·TAS +
          0.20·PCS + 0.10·DQS.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Model</TableHead>
              <TableHead>FFS</TableHead>
              <TableHead>TAS</TableHead>
              <TableHead>PCS</TableHead>
              <TableHead>DQS</TableHead>
              <TableHead>Overall</TableHead>
              <TableHead>Avg latency</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(([model, s], i) => (
              <TableRow key={model}>
                <TableCell className="font-medium">
                  {i === 0 && <span className="mr-1">🏆</span>}
                  <code className="text-xs">{model}</code>
                </TableCell>
                <TableCell><ScoreBadge score={s.FFS} /></TableCell>
                <TableCell><ScoreBadge score={s.TAS} /></TableCell>
                <TableCell><ScoreBadge score={s.PCS} /></TableCell>
                <TableCell><ScoreBadge score={s.DQS} /></TableCell>
                <TableCell><ScoreBadge score={s.Overall} className="font-bold" /></TableCell>
                <TableCell className="tabular-nums text-[--color-muted-foreground]">
                  {s.AvgLatency.toFixed(2)}s
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="model" fontSize={12} stroke="hsl(0 0% 42%)" />
              <YAxis domain={[0, 100]} fontSize={12} stroke="hsl(0 0% 42%)" />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid hsl(0 0% 90%)",
                  fontSize: 12,
                }}
                cursor={{ fill: "hsl(0 0% 96%)" }}
              />
              <Legend />
              <Bar dataKey="FFS" fill="hsl(0 72% 51%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="TAS" fill="hsl(0 0% 9%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="PCS" fill="hsl(0 60% 70%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="DQS" fill="hsl(0 0% 62%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
