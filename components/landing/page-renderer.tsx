import { SECTION_REGISTRY } from "@/components/landing/registry";
import { SECTION_META, type SectionType } from "@/components/landing/schemas";

export interface RenderableSection {
  id: string;
  type: string;
  content: unknown;
}

/**
 * Renders an ordered list of section blocks. Each block's `content` is validated
 * against its type's zod schema; unknown types and invalid content are skipped so a
 * single bad block can never take down the whole page.
 */
export function PageRenderer({ blocks }: { blocks: RenderableSection[] }) {
  return (
    <>
      {blocks.map((block) => {
        const entry = SECTION_REGISTRY[block.type as SectionType];
        const meta = SECTION_META[block.type as SectionType];
        if (!entry || !meta) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(`[PageRenderer] Unknown section type "${block.type}" — skipped.`);
          }
          return null;
        }

        const parsed = meta.schema.safeParse(block.content);
        if (!parsed.success) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(
              `[PageRenderer] Invalid content for section "${block.type}" (${block.id}) — skipped.`,
              parsed.error.issues
            );
          }
          return null;
        }

        const Component = entry.component;
        return <Component key={block.id} {...parsed.data} />;
      })}
    </>
  );
}
