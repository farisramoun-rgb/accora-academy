/** Rich-content adapter.
 *
 *  Older richContent payloads used flat shapes (`conceptSections` flat fields,
 *  `framework.steps/notes`); content written by the newer authoring tools stores
 *  `conceptSections[].parts` lists and `framework.blocks` instead. The study components
 *  now render both shapes directly (parts/blocks take precedence), so this adapter's job
 *  is only to guarantee the legacy fields the older components read are safe (e.g.
 *  `framework.steps` always an array) when the new shapes are absent — and to keep the
 *  new shapes (and the simulator specs inside concept sections) intact on the way through.

 *  Pure functions only: this module must stay free of app imports so it is testable standalone. */

type AnyRecord = Record<string, unknown>;

const asRecord = (value: unknown): AnyRecord => (value && typeof value === "object" ? (value as AnyRecord) : {});
const asString = (value: unknown): string | undefined => (typeof value === "string" && value.length > 0 ? value : undefined);

function markdownTable(columns: string[], rows: unknown[][]): string {
  const escape = (cell: unknown) => String(cell ?? "").replace(/\|/g, "\\|");
  const header = `| ${columns.map(escape).join(" | ")} |`;
  const divider = `| ${columns.map(() => "---").join(" | ")} |`;
  const body = rows.map((row) => `| ${row.map(escape).join(" | ")} |`).join("\n");
  return [header, divider, body].join("\n");
}

function normalizeFramework(value: unknown): unknown {
  const framework = asRecord(value);
  const blocks = Array.isArray(framework.blocks) ? framework.blocks.map(asRecord) : null;

  // Already in the flat shape the components expect (still guarded — `steps` is read un-defended).
  if (!blocks) return { ...framework, steps: Array.isArray(framework.steps) ? framework.steps : [] };

  const steps: { id: string; text: string }[] = [];
  const notes: string[] = [];
  for (const block of blocks) {
    const title = asString(block.title);
    const heading = title ? `**${title}**\n\n` : "";
    switch (block.kind) {
      case "steps":
        for (const step of (Array.isArray(block.steps) ? block.steps : []).map(asRecord)) {
          const text = asString(step.text);
          if (text) steps.push({ id: asString(step.id) ?? `step-${steps.length + 1}`, text });
        }
        break;
      case "notes":
      case "text":
        if (asString(block.text)) notes.push(`${heading}${asString(block.text)}`);
        break;
      case "bulletList": {
        const items = (Array.isArray(block.items) ? block.items : []).map((item) => {
          const text = typeof item === "string" ? item : asString(asRecord(item).text) ?? String(item);
          return `- ${text}`;
        });
        if (items.length > 0) notes.push(`${heading}${items.join("\n")}`);
        break;
      }
      case "table": {
        const columns = (Array.isArray(block.columns) ? block.columns : []).map(String);
        const rows = Array.isArray(block.rows) ? block.rows : [];
        if (columns.length > 0 && rows.length > 0) notes.push(`${heading}${markdownTable(columns, rows)}`);
        break;
      }
      default:
        break;
    }
  }

  return {
    mnemonic: asString(framework.mnemonic),
    mnemonicMeaning: asString(framework.mnemonicMeaning),
    steps,
    notes: notes.length > 0 ? notes.join("\n\n") : undefined,
  };
}

function normalizeConceptSection(value: unknown): unknown {
  const section = asRecord(value);
  const parts = Array.isArray(section.parts) ? section.parts.map(asRecord) : null;

  // Already in the flat shape the components expect.
  if (!parts) return section;

  let body = "";
  let plainLanguage = "";
  for (const part of parts) {
    const text = asString(part.text) ?? "";
    switch (part.kind) {
      case "definition": if (text) section.definition = text; break;
      case "analogy": if (text) section.analogy = text; break;
      case "examInsight": if (text) section.examInsight = text; break;
      case "plainLanguage": if (text) plainLanguage = text; break;
      case "body": if (text) body = text; break;
      // No dedicated slot in the flat shape — an illustrative example rides with the prose.
      case "example": plainLanguage = plainLanguage ? `${plainLanguage}\n\n${text}` : text; break;
      default: body = body ? `${body}\n\n${text}` : text; break;
    }
  }
  if (plainLanguage) section.plainLanguage = plainLanguage;
  if (body) section.body = body;
  const normalized: AnyRecord = {
    id: section.id,
    title: asString(section.title),
    definition: asString(section.definition),
    plainLanguage: asString(section.plainLanguage),
    analogy: asString(section.analogy),
    body: asString(section.body),
    examInsight: asString(section.examInsight),
  };
  // Pass-known extras the components know how to handle (e.g. the concept simulator).
  if (section.simulator) normalized.simulator = section.simulator;
  if (section.simulatorAr) normalized.simulatorAr = section.simulatorAr;
  return normalized;
}

export function normalizeRichContent(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const rich = { ...(value as AnyRecord) };

  // Newer block shape: the components render `blocks` directly, so pass it through
  // untouched (previously it was flattened to markdown notes here, which also turned
  // bullet items into "[object Object]" via String(item)). Only the legacy `steps`
  // field needs a safety default for older readers.
  const framework = asRecord(rich.framework);
  const frameworkBlocks = Array.isArray(framework.blocks) ? framework.blocks : null;
  rich.framework =
    frameworkBlocks && frameworkBlocks.length > 0
      ? { ...framework, steps: Array.isArray(framework.steps) ? framework.steps : [] }
      : normalizeFramework(rich.framework);

  if (Array.isArray(rich.conceptSections)) {
    rich.conceptSections = (rich.conceptSections as unknown[]).map((raw) => {
      const section = asRecord(raw);
      // Sections carrying document `parts` (and their simulator specs) pass through
      // intact: the concept renderer consumes parts directly.
      const parts = Array.isArray(section.parts) ? section.parts : null;
      return parts && parts.length > 0 ? section : normalizeConceptSection(section);
    });
  }
  return rich;
}
