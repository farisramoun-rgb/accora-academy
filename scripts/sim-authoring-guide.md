# Hand-authoring simulator specs

Goal: write one **valid** simulator spec per pending concept section. A spec is a small interactive
widget bound to that concept: sliders (params) drive formulas (outputs), optionally charted; or a
scenario picker with named cases. It must teach the concept accurately — no filler, no invented
external statistics.

## Schema (zod, `lib/simulation/spec.ts`)

```ts
{
  kind: "formula" | "scenario",           // formula REQUIRES outputs; scenario REQUIRES scenarios
  title?: string,                          // <=140, REQUIRED by the saver
  caption?: string,                        // <=600, strongly recommended
  insight?: string,                        // <=900, REQUIRED by the saver
  params: [{                               // 1-6, names unique
    name: string,                          // identifier: [a-zA-Z_][a-zA-Z0-9_]*, <=32
    label: string,                         // <=64
    min: number, max: number,              // max > 0; min <= default <= max
    step: number,                          // > 0
    default: number,
    unit?: string,                         // <=16, e.g. "$", "%", "units", "years"
    description?: string                   // <=200
  }],
  outputs?: [{                             // 1-3; may reference params AND earlier outputs
    name: string,                          // identifier, <=32
    label: string,                         // <=64
    formula: string,                       // <=200, see language below
    precision?: 0|1|2|3|4,
    emphasis?: boolean
  }],
  scenarios?: [{                           // 1-5 (scenario kind)
    label: string,                         // <=64
    description: string,                   // <=600
    changes: [{ name: string, value: number }]   // <=6, name must be a param
  }],
  chart?: {                                // optional; sweep must be a param, series must be outputs
    sweep: string,
    series: string[],                      // 1-3 output names
    xAxisLabel?: string,                   // <=48
    yAxisLabel?: string,                   // <=48
    samples?: number                       // 8-48
  }
}
```

## Formula language

Operators `+ - * / %`, parentheses, unary minus. Functions:
`min(a,b,...)`, `max(a,b,...)`, `abs(x)`, `round(x[,step])`, `floor(x)`, `ceil(x)`, `sqrt(x)`, `pow(a,b)`.
No other functions, no strings, no comparisons, no ternaries. Formulas must stay finite across each
param's full min..max range (the saver evaluates defaults, all-min, all-max).

## Quality bar

- Ground the spec in the section's actual content (provided as `context`). If the concept is
  qualitative (e.g. "Why the CMA tests this"), use **scenario** with meaningful cases, not a fake formula.
- Params must be things a learner would vary and that change the answer. 2–5 is typical.
- Units and labels must be precise (`$`, `%`, `units`, `days`). Defaults must be realistic.
- `insight` states the concept's takeaway in 1–2 sentences; it is shown as the "why it matters" line.
- `caption` explains what the widget shows.
- Do NOT invent real-world company data, rates, or citations. Use illustrative round numbers.
- Title should name the concept, not the widget ("Straight-Line vs. Double-Declining Depreciation").

## Examples

Formula:
```json
{
  "kind": "formula",
  "title": "Straight-Line vs. Double-Declining Depreciation",
  "caption": "Compare first-year and cumulative depreciation under both methods.",
  "insight": "Double-declining front-loads depreciation, so early expense is higher and book value falls faster than straight-line.",
  "params": [
    { "name": "cost", "label": "Asset Cost", "min": 1000, "max": 1000000, "step": 1000, "default": 100000, "unit": "$" },
    { "name": "salvage", "label": "Salvage Value", "min": 0, "max": 100000, "step": 1000, "default": 10000, "unit": "$" },
    { "name": "life", "label": "Useful Life", "min": 1, "max": 20, "step": 1, "default": 5, "unit": "years" }
  ],
  "outputs": [
    { "name": "sl_expense", "label": "Straight-Line Annual Expense", "formula": "(cost - salvage) / life", "precision": 0, "emphasis": true },
    { "name": "ddb_expense", "label": "Double-Declining Year 1 Expense", "formula": "min(cost * (2 / life), cost - salvage)", "precision": 0, "emphasis": true }
  ],
  "chart": { "sweep": "life", "series": ["sl_expense", "ddb_expense"], "xAxisLabel": "Useful Life (years)", "yAxisLabel": "Annual Expense ($)" }
}
```

Scenario:
```json
{
  "kind": "scenario",
  "title": "Control Environment - Tone at the Top",
  "caption": "See how governance signals shift the assessed control risk.",
  "insight": "A weak tone at the top undermines every other control, so it dominates the overall assessment.",
  "params": [
    { "name": "tone", "label": "Tone at the Top (0-100)", "min": 0, "max": 100, "step": 5, "default": 60 },
    { "name": "monitoring", "label": "Ongoing Monitoring (0-100)", "min": 0, "max": 100, "step": 5, "default": 55 }
  ],
  "outputs": [
    { "name": "control_risk", "label": "Assessed Control Risk", "formula": "100 - (tone * 0.6 + monitoring * 0.4)", "precision": 0, "emphasis": true }
  ],
  "scenarios": [
    { "label": "Strong culture", "description": "Ethics championed by leadership with active monitoring.", "changes": [{ "name": "tone", "value": 90 }, { "name": "monitoring", "value": 85 }] },
    { "label": "Weak culture", "description": "Leadership ignores ethics and monitoring is ad hoc.", "changes": [{ "name": "tone", "value": 20 }, { "name": "monitoring", "value": 25 }] }
  ],
  "chart": { "sweep": "tone", "series": ["control_risk"], "xAxisLabel": "Tone at the Top", "yAxisLabel": "Control Risk" }
}
```

## Workflow

1. Get your slice (never crosses a topic boundary):
   `npx tsx scripts/sim-pending.mts --topic-offset <N> --topic-limit <M> --out scripts/sim-batches/pending-<id>.json`
   The file lists `topics[].items[]` with `topicId`, `conceptIndex`, `conceptLabel`, `context`.
2. Author specs in chunks of 3–6 concepts. Write them to
   `scripts/sim-batches/specs-<id>.json` as `[{ "topicId": "...", "conceptIndex": N, "spec": { ... } }]`.
3. Validate and save each chunk:
   `npx tsx scripts/sim-save.mts scripts/sim-batches/specs-<id>.json`
4. If the saver reports failures, fix those specs and re-run until `saved + skipped = all entries`
   and `failed: 0`. Do not stop with failures outstanding.
5. Keep going until every concept in your slice is saved or already valid. Then report:
   `slice <id>: saved X, skipped Y, remaining Z` (Z must be 0).

Rules:
- Only touch the concepts in your slice; do not edit scripts or other topics.
- Do not overwrite an existing valid spec (the saver skips it).
- If a concept genuinely cannot support a meaningful simulator, still author the best honest
  scenario-based spec — never leave it empty.
