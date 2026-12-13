"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { StatTile } from "@/components/admin/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Activity, AlertTriangle, Coins, Save, Users } from "lucide-react";

interface AiSettings {
  tutorEnabled: boolean;
  model: string;
  fallbackEnabled: boolean;
  fallbackModel: string;
  perStudentDailyRequests: number;
  perStudentDailyTokens: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  globalDailyRequests: number;
  globalDailyTokens: number;
  maxConcurrent: number;
  requestTimeoutMs: number;
}

interface DailyRow {
  day: string;
  requests: number;
  tokens: number;
  inputTokens: number;
  outputTokens: number;
}

interface TopUser {
  userId: string;
  name: string | null;
  email: string | null;
  requests: number;
  tokens: number;
}

interface ProviderErrorRow {
  id: string;
  model: string;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string | null };
}

interface UsagePayload {
  today: {
    requests: number;
    tokens: number;
    errors: number;
    activeStudents: number;
    requestLimit: number;
    tokenLimit: number;
  };
  daily: DailyRow[];
  topUsers: TopUser[];
  errors: ProviderErrorRow[];
  providerConfigured: boolean;
}

const NUMBER_FIELDS: Array<{
  key: keyof AiSettings;
  label: string;
  help: string;
}> = [
  { key: "perStudentDailyRequests", label: "Requests per student / day", help: "Hard cap per student, UTC day." },
  { key: "perStudentDailyTokens", label: "Tokens per student / day", help: "Reserved before each call, settled after." },
  { key: "globalDailyRequests", label: "Global requests / day", help: "All students combined." },
  { key: "globalDailyTokens", label: "Global tokens / day", help: "Keep at or below the provider's daily free allowance." },
  { key: "maxInputTokens", label: "Max input tokens", help: "Curriculum context is trimmed to fit." },
  { key: "maxOutputTokens", label: "Max output tokens", help: "Upper bound for one reply." },
  { key: "maxConcurrent", label: "Max concurrent calls", help: "Global queue depth across Workers." },
  { key: "requestTimeoutMs", label: "Request timeout (ms)", help: "Includes provider retries." },
];

export default function AiControlsPage() {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [usage, setUsage] = useState<UsagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [settingsRes, usageRes] = await Promise.all([
        fetch("/api/admin/ai/settings"),
        fetch("/api/admin/ai/usage?days=7"),
      ]);
      if (!settingsRes.ok || !usageRes.ok) throw new Error("load failed");
      const settingsJson = (await settingsRes.json()) as {
        data: { settings: AiSettings; models: string[] };
      };
      const usageJson = (await usageRes.json()) as { data: UsagePayload };
      setSettings(settingsJson.data.settings);
      setModels(settingsJson.data.models);
      setUsage(usageJson.data);
    } catch {
      toast.error("Could not load AI controls.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/ai/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await res.json().catch(() => null)) as
        | { data?: AiSettings; error?: string }
        | null;
      if (!res.ok) throw new Error(body?.error ?? "Save failed");
      if (body?.data) setSettings(body.data);
      toast.success("AI Tutor controls saved.");
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function setNumber(key: keyof AiSettings, value: string) {
    const parsed = Number.parseInt(value, 10);
    setSettings((current) =>
      current ? { ...current, [key]: Number.isFinite(parsed) ? parsed : 0 } : current,
    );
  }

  if (loading) return <Loading />;
  if (!settings) {
    return (
      <div className="space-y-6">
        <PageHeader title="AI Controls" description="Tutor availability, free-tier limits and usage" />
        <p className="text-sm text-muted-foreground">AI controls could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="AI Controls"
          description="Tutor availability, free-tier limits, concurrency and usage"
        />
        <Button onClick={save} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Saving..." : "Save changes"}
        </Button>
      </div>

      {usage && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            label={`Requests today (of ${usage.today.requestLimit})`}
            value={usage.today.requests}
            icon={Activity}
            tone={usage.today.requests >= usage.today.requestLimit ? "critical" : "default"}
          />
          <StatTile
            label={`Tokens today (of ${usage.today.tokenLimit.toLocaleString()})`}
            value={usage.today.tokens.toLocaleString()}
            icon={Coins}
            tone={usage.today.tokens >= usage.today.tokenLimit ? "critical" : "default"}
          />
          <StatTile label="Errors today" value={usage.today.errors} icon={AlertTriangle} tone={usage.today.errors > 0 ? "warning" : "good"} />
          <StatTile label="Students active today" value={usage.today.activeStudents} icon={Users} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Availability &amp; model</CardTitle>
            <CardDescription>
              Only Free-plan models are selectable. The tutor never switches to a paid model.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={settings.tutorEnabled}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, tutorEnabled: checked === true })
                }
              />
              <span>
                AI Tutor enabled
                <span className="block text-xs text-muted-foreground">
                  Emergency switch: off stops every AI request without affecting the rest of Accora.
                </span>
              </span>
            </label>

            <div className="space-y-2">
              <Label>Approved free model</Label>
              <Select
                value={settings.model}
                onValueChange={(value) => value && setSettings({ ...settings, model: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {models.map((model) => (
                    <SelectItem key={model} value={model}>
                      {model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 rounded-lg border p-3">
              <label className="flex items-center gap-3 text-sm">
                <Checkbox
                  checked={settings.fallbackEnabled}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, fallbackEnabled: checked === true })
                  }
                />
                <span>
                  Allow free fallback model
                  <span className="block text-xs text-muted-foreground">
                    Disabled by default. Only retries transient failures on the other free model;
                    never used when the daily allowance is exhausted and never a paid model.
                  </span>
                </span>
              </label>
              <Select
                value={settings.fallbackModel}
                onValueChange={(value) =>
                  value && setSettings({ ...settings, fallbackModel: value })
                }
                disabled={!settings.fallbackEnabled}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {models
                    .filter((model) => model !== settings.model)
                    .map((model) => (
                      <SelectItem key={model} value={model}>
                        {model}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant={usage?.providerConfigured ? "default" : "destructive"}>
                {usage?.providerConfigured ? "Provider key configured" : "Provider key missing"}
              </Badge>
              <Badge variant="outline">Experiential Labs · Free plan</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily limits</CardTitle>
            <CardDescription>
              Application-side caps. The provider&apos;s Free plan also enforces 10 requests/minute,
              250K tokens/minute and 1M tokens/day shared across its free models.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {NUMBER_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label htmlFor={field.key}>{field.label}</Label>
                <Input
                  id={field.key}
                  type="number"
                  min={0}
                  value={settings[field.key] as number}
                  onChange={(event) => setNumber(field.key, event.target.value)}
                />
                <p className="text-xs text-muted-foreground">{field.help}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {usage && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Last 7 days</CardTitle>
              <CardDescription>Requests and tokens recorded by the tutor.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Day (UTC)</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usage.daily.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-sm text-muted-foreground">
                        No usage recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    usage.daily.map((row) => (
                      <TableRow key={row.day}>
                        <TableCell>{row.day}</TableCell>
                        <TableCell className="text-right">{row.requests}</TableCell>
                        <TableCell className="text-right">{row.tokens.toLocaleString()}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Heaviest students today</CardTitle>
              <CardDescription>Top 10 by request count. No conversation content is shown.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usage.topUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-sm text-muted-foreground">
                        No tutor requests today.
                      </TableCell>
                    </TableRow>
                  ) : (
                    usage.topUsers.map((row) => (
                      <TableRow key={row.userId}>
                        <TableCell>
                          <span className="block text-sm">{row.name ?? "Unnamed"}</span>
                          <span className="block text-xs text-muted-foreground">{row.email ?? row.userId}</span>
                        </TableCell>
                        <TableCell className="text-right">{row.requests}</TableCell>
                        <TableCell className="text-right">{row.tokens.toLocaleString()}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {usage && (
        <Card>
          <CardHeader>
            <CardTitle>Recent provider errors</CardTitle>
            <CardDescription>
              Last 20 failed calls. Messages are provider diagnostics, never student conversations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Detail</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usage.errors.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-sm text-muted-foreground">
                      No provider errors recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  usage.errors.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {new Date(row.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs">{row.user.email ?? row.user.name ?? row.user.id}</TableCell>
                      <TableCell className="text-xs">{row.model}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.errorCode ?? "unknown"}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[28rem] truncate text-xs text-muted-foreground">
                        {row.errorMessage ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
