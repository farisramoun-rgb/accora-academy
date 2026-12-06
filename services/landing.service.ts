import { prisma } from "@/lib/prisma";
import type { RenderableSection } from "@/components/landing/page-renderer";
import { SECTION_META, type SectionType } from "@/components/landing/schemas";
import { DEFAULT_HOME_SECTIONS } from "@/constants/landing";

const DEFAULT_PAGE = "home";

/**
 * A section is "empty" when it carries no real content for its type — e.g. a testimonials
 * section with no items. Empty sections are hidden so the landing never shows placeholder
 * or empty proof.
 */
function isEmptySection(type: string, content: unknown): boolean {
  if (type === "testimonials") {
    const items = (content as { items?: unknown[] })?.items;
    return !Array.isArray(items) || items.length === 0;
  }
  return false;
}

/**
 * Sections to render for a page: visible rows ordered by `order`. When the page has no
 * rows yet, fall back to the typed default config so the site renders before any content
 * is authored. Content validation happens downstream in PageRenderer.
 */
export async function getPageSections(page: string = DEFAULT_PAGE): Promise<RenderableSection[]> {
  const rows = await prisma.pageSection.findMany({
    where: { page, isVisible: true },
    orderBy: { order: "asc" },
  });

  if (rows.length > 0) {
    return rows
      .filter((r) => !isEmptySection(r.type, r.content))
      .map((r) => ({ id: r.id, type: r.type, content: r.content }));
  }

  if (page === DEFAULT_PAGE) {
    return DEFAULT_HOME_SECTIONS.map((s, i) => ({
      id: `default-${s.type}-${i}`,
      type: s.type,
      content: s.content,
    }));
  }

  return [];
}

/** All rows for a page including hidden ones — for the admin editor. */
export async function listPageSections(page: string = DEFAULT_PAGE) {
  return prisma.pageSection.findMany({
    where: { page },
    orderBy: { order: "asc" },
  });
}

function isSectionType(type: string): type is SectionType {
  return type in SECTION_META;
}

/** Create a new section from its registered defaults, appended to the end. */
export async function createSection(page: string, type: string) {
  if (!isSectionType(type)) {
    throw new Error(`Unknown section type: ${type}`);
  }
  const max = await prisma.pageSection.aggregate({
    where: { page },
    _max: { order: true },
  });
  return prisma.pageSection.create({
    data: {
      page,
      type,
      order: (max._max.order ?? 0) + 1,
      content: SECTION_META[type].defaults as object,
    },
  });
}

/** Update a section's content and/or visibility. Content is validated against its type schema. */
export async function updateSection(
  id: string,
  data: { content?: unknown; isVisible?: boolean }
) {
  const existing = await prisma.pageSection.findUnique({ where: { id } });
  if (!existing) throw new Error("Section not found");

  const update: { content?: object; isVisible?: boolean } = {};

  if (data.content !== undefined) {
    if (!isSectionType(existing.type)) {
      throw new Error(`Unknown section type: ${existing.type}`);
    }
    const parsed = SECTION_META[existing.type].schema.safeParse(data.content);
    if (!parsed.success) {
      throw new Error(
        `Invalid content: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(", ")}`
      );
    }
    update.content = parsed.data as object;
  }

  if (data.isVisible !== undefined) {
    update.isVisible = data.isVisible;
  }

  return prisma.pageSection.update({ where: { id }, data: update });
}

/** Persist a new ordering for a page given section ids in the desired order. */
export async function reorderSections(page: string, orderedIds: string[]) {
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.pageSection.update({
        where: { id },
        data: { order: index + 1 },
      })
    )
  );
  return listPageSections(page);
}

export async function deleteSection(id: string) {
  return prisma.pageSection.delete({ where: { id } });
}
