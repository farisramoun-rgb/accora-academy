/**
 * Certifications that exist in the DB but are not yet offered publicly (content
 * incomplete). Hidden from every public listing/detail surface; admin screens
 * still see them. Remove a slug here to relaunch it — no data change needed.
 */
export const HIDDEN_CERTIFICATION_SLUGS: readonly string[] = ["acca"];

export function isHiddenCertificationSlug(slug: string): boolean {
  return HIDDEN_CERTIFICATION_SLUGS.includes(slug);
}

/** Prisma where-fragment excluding hidden certifications from public queries. */
export const visibleCertificationWhere = {
  slug: { notIn: [...HIDDEN_CERTIFICATION_SLUGS] },
};
