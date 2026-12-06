"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { parseSimulatorSpec, type SimulatorParam, type SimulatorSpec } from "@/lib/simulation/spec";
import { compileFormula, FormulaError, type Scope as EvalScope } from "@/lib/simulation/eval";

/** Simulator series colours: deliberately distinct hues per line (the theme's `--chart-N`
 *  tokens are same-family shades, which makes multiple lines hard to tell apart). A brighter
 *  set is used under the dark-family themes (dark, midnight) so lines stay clear on dark.
 *  One constant white halo on the dots reads on every theme. */
const LIGHT_SERIES_COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed"];
const DARK_SERIES_COLORS = ["#60a5fa", "#34d399", "#fbbf24", "#f87171", "#a78bfa"];
const DARK_THEME_CLASSES = ["dark", "midnight"];

function useSimulatorSeriesColors(count: number): string[] {
  const [colors, setColors] = useState(() => LIGHT_SERIES_COLORS.slice(0, Math.max(count, 1)));
  useEffect(() => {
    const resolve = () => {
      const root = document.documentElement;
      const isDark = DARK_THEME_CLASSES.some((name) => root.classList.contains(name));
      const palette = isDark ? DARK_SERIES_COLORS : LIGHT_SERIES_COLORS;
      const next = palette.slice(0, Math.max(count, 1));
      setColors((prev) => (prev.join("|") === next.join("|") ? prev : next));
    };
    resolve();
    const observer = new MutationObserver(resolve);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [count]);
  return colors.slice(0, Math.max(count, 1));
}

/** Interactive simulator bound to one concept section.
 *
 *  Two input modes share one spec shape:
 *  - `formula`: a slider per parameter driving computed output cards (+ the graph).
 *  - `scenario`: preset scenario toggles ("cut price 10%") that swap parameter values.
 *  The graph, when the spec has one, sweeps a parameter across its range and plots the outputs.
 *  Specs arrive as raw JSON from the DB and are validated here — an invalid spec renders nothing. */
export function ConceptSimulator({ spec }: { spec: unknown }) {
  const parsed = useMemo(() => parseSimulatorSpec(spec), [spec]);
  if (!parsed) return null;
  return <SimulatorBody spec={parsed} />;
}

function SimulatorBody({ spec }: { spec: SimulatorSpec }) {
  // Single live scope shared by controls and chart: moving a slider (or picking a
  // scenario) re-sweeps the chart with the OTHER parameters at their current values
  // and moves the marker dot to the current position.
  const [values, setValues] = useState<EvalScope>(() => {
    const scope = initialValues(spec);
    if (spec.kind === "scenario") {
      for (const change of spec.scenarios?.[0]?.changes ?? []) {
        if (change.name in scope) scope[change.name] = change.value;
      }
    }
    return scope;
  });
  return (
    // Theme tokens only (primary/accent/etc.) so the widget recolours with the active
    // theme — light, dark, ocean, forest, sunset, midnight — instead of a fixed palette.
    <div className="rounded-xl border border-primary/40 bg-primary/10 p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {spec.title ?? (spec.kind === "formula" ? "Formula simulator" : "Scenario simulator")}
        </p>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-w-0">
          {spec.kind === "formula" ? (
            <FormulaControls spec={spec} values={values} setValues={setValues} />
          ) : (
            <ScenarioControls spec={spec} values={values} setValues={setValues} />
          )}
        </div>
        {spec.chart && (
          <SimulatorChart
            spec={spec}
            values={values}
            // Dragging across the chart scrubs the swept parameter (formula kind only —
            // scenario kind keeps its preset buttons as the source of truth).
            onScrub={
              spec.kind === "formula"
                ? (value) => setValues({ ...values, [spec.chart!.sweep]: value })
                : undefined
            }
          />
        )}
      </div>

      {spec.caption && <p className="mt-3 text-xs text-muted-foreground">{spec.caption}</p>}
      {spec.insight && (
        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-primary">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {spec.insight}
        </p>
      )}
    </div>
  );
}

/** Compiles every output formula once per spec; fails gracefully per output at eval time. */
function useCompiledOutputs(spec: SimulatorSpec) {
  return useMemo(() => {
    const compiled: Record<string, (scope: EvalScope) => number> = {};
    for (const output of spec.outputs ?? []) {
      try {
        compiled[output.name] = compileFormula(output.formula);
      } catch {
        // Uncompiled outputs render "—" instead of taking the widget down.
      }
    }
    return compiled;
  }, [spec]);
}

function initialValues(spec: SimulatorSpec): EvalScope {
  const scope: EvalScope = {};
  for (const param of spec.params) scope[param.name] = param.default;
  return scope;
}

/** One slider per parameter. `sweepName` (the chart's swept parameter, when any) is badged
 *  so learners can tell "moves the marker along the curve" apart from the other sliders,
 *  which reshape the curve itself. */
function ParamSliders({
  params,
  values,
  onChange,
  sweepName,
}: {
  params: SimulatorParam[];
  values: EvalScope;
  onChange: (name: string, value: number) => void;
  sweepName?: string;
}) {
  return (
    <div className="space-y-3">
      {params.map((param) => (
        <div key={param.name}>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor={`sim-${param.name}`} className="text-xs font-medium">
              {param.label}
              {param.name === sweepName && (
                <span className="ml-1 rounded bg-primary/15 px-1 py-px text-[10px] font-semibold text-primary">
                  chart axis
                </span>
              )}
              {param.description && <span className="ml-1 text-muted-foreground">— {param.description}</span>}
            </label>
            <span className="text-xs font-semibold tabular-nums">
              {formatNumber(values[param.name] ?? param.default)}
              {param.unit ? ` ${param.unit}` : ""}
            </span>
          </div>
          <input
            id={`sim-${param.name}`}
            type="range"
            className="mt-1 w-full accent-primary"
            min={param.min}
            max={param.max}
            step={param.step}
            value={values[param.name] ?? param.default}
            onChange={(event) => onChange(param.name, Number(event.target.value))}
          />
        </div>
      ))}
    </div>
  );
}

function FormulaControls({ spec, values, setValues }: { spec: SimulatorSpec; values: EvalScope; setValues: (next: EvalScope) => void }) {
  const compiled = useCompiledOutputs(spec);

  return (
    <div>
      {spec.outputs && spec.outputs.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {spec.outputs.map((output) => (
            <OutputChip
              key={output.name}
              label={output.label}
              values={evaluateOutput(output.name, compiled, values)}
              precision={output.precision}
              emphasis={output.emphasis}
            />
          ))}
        </div>
      )}
      <ParamSliders
        params={spec.params}
        values={values}
        sweepName={spec.chart?.sweep}
        onChange={(name, value) => setValues({ ...values, [name]: value })}
      />
    </div>
  );
}

function ScenarioControls({ spec, values, setValues }: { spec: SimulatorSpec; values: EvalScope; setValues: (next: EvalScope) => void }) {
  const scenarios = spec.scenarios ?? [];
  const [active, setActive] = useState(0);
  const compiled = useCompiledOutputs(spec);

  const applyScenario = (i: number) => {
    setActive(i);
    const scope = initialValues(spec);
    for (const change of scenarios[i]?.changes ?? []) {
      if (change.name in scope) scope[change.name] = change.value;
    }
    setValues(scope);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {scenarios.map((scenario, i) => (
          <button
            key={scenario.label}
            type="button"
            onClick={() => applyScenario(i)}
            aria-pressed={i === active}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              i === active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {scenario.label}
          </button>
        ))}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        {active >= 0
          ? scenarios[active]?.description
          : "Custom mix — you've moved a slider. Pick a scenario above to reset."}
      </p>

      {spec.outputs && spec.outputs.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {spec.outputs.map((output) => (
            <OutputChip
              key={output.name}
              label={output.label}
              values={evaluateOutput(output.name, compiled, values)}
              precision={output.precision}
              emphasis={output.emphasis}
            />
          ))}
        </div>
      )}

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold">Adjust the values</p>
        <ParamSliders
          params={spec.params}
          values={values}
          sweepName={spec.chart?.sweep}
          onChange={(name, value) => {
            setActive(-1);
            setValues({ ...values, [name]: value });
          }}
        />
      </div>
    </div>
  );
}

function evaluateOutput(
  name: string,
  compiled: Record<string, (scope: EvalScope) => number>,
  scope: EvalScope,
): number | string {
  const fn = compiled[name];
  if (!fn) return "—";
  try {
    return fn(scope);
  } catch (runtimeError) {
    return runtimeError instanceof FormulaError ? "—" : "—";
  }
}

function OutputChip({
  label,
  values,
  precision,
  emphasis,
}: {
  label: string;
  values: number | string;
  precision?: number;
  emphasis?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card px-3 py-1.5 text-card-foreground shadow-sm",
        emphasis && "border-primary/60 bg-primary/10",
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("text-base font-semibold tabular-nums", emphasis && "text-primary")}>
        {typeof values === "number"
          ? formatNumber(values, precision ?? inferPrecision(values))
          : "—"}
      </p>
    </div>
  );
}

/** Sweep the chart's parameter across [min, max], evaluating each series at every sample. */
function SimulatorChart({
  spec,
  values,
  onScrub,
}: {
  spec: SimulatorSpec;
  values: EvalScope;
  /** Dragging across the chart scrubs the swept parameter (formula kind only). */
  onScrub?: (value: number) => void;
}) {
  const chart = spec.chart!;
  const sweepParam = spec.params.find((param) => param.name === chart.sweep);
  const chartColors = useSimulatorSeriesColors(5);

  const { data, current } = useMemo(() => {
    const empty = {
      data: [] as Array<{ x: number; [output: string]: number | null }>,
      current: null as null | { x: number; values: Record<string, number | null> },
    };
    if (!sweepParam || (spec.outputs ?? []).length === 0) return empty;
    const compiled: Record<string, (scope: EvalScope) => number> = {};
    try {
      for (const output of spec.outputs ?? []) compiled[output.name] = compileFormula(output.formula);
    } catch {
      return empty;
    }
    const samples = chart.samples ?? 40;
    const stepCount = Math.max(1, Math.round((sweepParam.max - sweepParam.min) / (sweepParam.step || 1)));
    const effectiveSamples = Math.min(samples, Math.max(4, stepCount));
    const delta = (sweepParam.max - sweepParam.min) / effectiveSamples;

    const points: { x: number; [output: string]: number | null }[] = [];
    for (let i = 0; i <= effectiveSamples; i += 1) {
      const x = sweepParam.min + delta * i;
      // Live baseline: every non-swept parameter follows the current slider/scenario values.
      const baseline: EvalScope = { ...values, [sweepParam.name]: x };
      const point: { x: number; [output: string]: number | null } = { x };
      for (const output of spec.outputs ?? []) {
        try {
          point[output.name] = compiled[output.name]?.(baseline) ?? null;
        } catch {
          point[output.name] = null;
        }
      }
      points.push(point);
    }

    const currentValues: Record<string, number | null> = {};
    for (const output of spec.outputs ?? []) {
      try {
        currentValues[output.name] = compiled[output.name]?.(values) ?? null;
      } catch {
        currentValues[output.name] = null;
      }
    }
    return {
      data: points,
      current: { x: values[sweepParam.name] ?? sweepParam.default, values: currentValues },
    };
  }, [spec, values, sweepParam, chart.samples]);

  if (!sweepParam || data.length === 0) return null;

  const series = (chart.series ?? []).filter((name) => name in data[0]);
  if (series.length === 0) return null;

  const outputOf = (name: string) => (spec.outputs ?? []).find((output) => output.name === name);
  const seriesColors: Record<string, string> = Object.fromEntries(series.map((name, i) => [name, chartColors[i]]));

  // Snap a chart-drag position onto the swept slider's own step grid so the chart and
  // the slider always agree exactly.
  const snapScrubValue = (raw: number): number => {
    const step = sweepParam.step || 1;
    const snapped = sweepParam.min + Math.round((raw - sweepParam.min) / step) * step;
    return Number(Math.min(sweepParam.max, Math.max(sweepParam.min, snapped)).toFixed(6));
  };

  return (
    <div className="min-w-0 text-muted-foreground">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
            onMouseMove={(chartState, event) => {
              if (!onScrub || event?.buttons !== 1) return;
              const raw = Number(chartState?.activeLabel);
              if (!Number.isFinite(raw)) return;
              onScrub(snapScrubValue(raw));
            }}
          >
            <CartesianGrid strokeDasharray="3 3" className="[&>line]:stroke-border" />
            <XAxis
              dataKey="x"
              type="number"
              domain={["dataMin", "dataMax"]}
              tick={{ fontSize: 11, fill: "currentColor" }}
              tickLine={false}
              axisLine={{ stroke: "currentColor", strokeOpacity: 0.35 }}
              tickFormatter={(value) => formatNumber(Number(value))}
              label={
                chart.xAxisLabel
                  ? { value: chart.xAxisLabel, position: "insideBottom", fontSize: 10, offset: -2, fill: "currentColor" }
                  : undefined
              }
            />
            <YAxis
              width={72}
              tick={{ fontSize: 11, fill: "currentColor" }}
              tickLine={false}
              axisLine={{ stroke: "currentColor", strokeOpacity: 0.35 }}
              tickFormatter={(value) => formatCompact(Number(value))}
            />
            <Tooltip
              cursor={{ stroke: chartColors[0], strokeDasharray: "4 4", strokeWidth: 1 }}
              content={
                <ChartTooltip
                  sweepLabel={sweepParam.label}
                  sweepUnit={sweepParam.unit}
                  series={series}
                  outputs={spec.outputs ?? []}
                  colors={seriesColors}
                />
              }
            />
            {series.map((name, i) => (
              <Line
                key={name}
                type="monotone"
                dataKey={name}
                stroke={chartColors[i]}
                strokeWidth={2.5}
                dot={{ r: 3, strokeWidth: 0, fillOpacity: 0.9 }}
                isAnimationActive
                animationDuration={250}
                animationEasing="ease-out"
                connectNulls
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
              />
            ))}
            {current && <ReferenceLine x={current.x} stroke={chartColors[0]} strokeDasharray="3 3" />}
            {current &&
              series.map((name, i) => {
                const y = current.values[name];
                if (y == null) return null;
                return (
                  <ReferenceDot
                    key={name}
                    x={current.x}
                    y={y}
                    r={5}
                    fill={chartColors[i]}
                    stroke="#fff"
                    strokeWidth={1.5}
                  />
                );
              })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {/* Legend + current-point values in one panel: legend row on top (line swatches
          matching the chart lines, unit label pushed to the right), live values below. */}
      <div className="mt-2 overflow-hidden rounded-lg border border-border bg-card/80 text-card-foreground shadow-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Legend</span>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {series.map((name, i) => (
              <li key={name} className="flex items-center gap-1.5 whitespace-nowrap text-[11px]">
                <span
                  className="inline-block h-[3px] w-4 shrink-0 rounded-full"
                  style={{ backgroundColor: chartColors[i] }}
                  aria-hidden="true"
                />
                <span className="font-medium">{outputOf(name)?.label ?? name}</span>
              </li>
            ))}
          </ul>
          {chart.yAxisLabel && (
            <span className="ml-auto text-[11px] whitespace-nowrap text-muted-foreground">({chart.yAxisLabel})</span>
          )}
        </div>
        {current && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="text-[11px] font-semibold whitespace-nowrap">Current point</span>
            <span className="text-[11px] tabular-nums whitespace-nowrap">
              {sweepParam.label}:{" "}
              <span className="font-semibold">
                {formatNumber(current.x)}
                {sweepParam.unit ? ` ${sweepParam.unit}` : ""}
              </span>
            </span>
            {series.map((name, i) => {
              const value = current.values[name];
              if (value == null) return null;
              return (
                <span key={name} className="flex items-center gap-1.5 text-[11px] tabular-nums whitespace-nowrap">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: chartColors[i] }}
                    aria-hidden="true"
                  />
                  <span className="text-muted-foreground">{outputOf(name)?.label ?? name}:</span>
                  <span className="font-semibold">{formatNumber(value, outputOf(name)?.precision)}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Hover any point for its values.
        {onScrub ? " Drag across the chart to move the " + sweepParam.label + " slider." : ""}
      </p>
    </div>
  );
}

/** Hover card for the simulator chart: the swept parameter's value at the hovered point,
 *  then every series' value there (color dot + label + value at the output's own precision).
 *  Recharts injects active/payload/label into this element; the rest are our props. */
function ChartTooltip({
  active,
  payload,
  label,
  sweepLabel,
  sweepUnit,
  series,
  outputs,
  colors,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string | number;
    value?: number | string | null;
    color?: string;
    stroke?: string;
  }>;
  label?: number | string;
  sweepLabel: string;
  sweepUnit?: string;
  series: string[];
  outputs: Array<{ name: string; label: string; precision?: number }>;
  colors: Record<string, string>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const byName = new Map(payload.map((entry) => [String(entry.name), entry]));
  const outputOf = (name: string) => outputs.find((output) => output.name === name);

  return (
    <div className="min-w-44 rounded-lg border border-border bg-popover px-3 py-2 text-popover-foreground shadow-md">
      <p className="text-[11px] font-semibold tabular-nums">
        {sweepLabel}: {formatNumber(Number(label))}
        {sweepUnit ? ` ${sweepUnit}` : ""}
      </p>
      <div className="mt-1 space-y-0.5">
        {series.map((name) => {
          const entry = byName.get(name);
          const value = entry?.value;
          return (
            <div key={name} className="flex items-center gap-1.5 text-[11px] tabular-nums">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry?.color ?? entry?.stroke ?? colors[name] }}
                aria-hidden="true"
              />
              <span className="text-muted-foreground">{outputOf(name)?.label ?? name}:</span>
              <span className="ml-auto font-semibold">
                {value == null || value === "" ? "—" : formatNumber(Number(value), outputOf(name)?.precision)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function inferPrecision(value: number): number {
  if (Number.isInteger(value)) return 0;
  const abs = Math.abs(value);
  if (abs >= 1000) return 0;
  if (abs >= 10) return 1;
  return 2;
}

function formatNumber(value: number, precision?: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: precision ?? inferPrecision(value),
  });
}

function formatCompact(value: number): string {
  if (Math.abs(value) >= 10_000) {
    return value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });
  }
  return formatNumber(value);
}
