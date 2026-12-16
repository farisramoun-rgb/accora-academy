import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";

/**
 * Capability signals for the hero band — counts verifiable from real content, never
 * popularity or outcome claims (ADR 0001). Computed from the DB so the numbers can never
 * drift into fabrication; they are always exactly what the product actually contains.
 */
export async function getCapabilitySignals() {
  const [certifications, topics, questions] = await Promise.all([
    prisma.certification.count({ where: visibleCertificationWhere }),
    prisma.topic.count({ where: { isPublished: true } }),
    prisma.question.count(),
  ]);

  return { certifications, topics, questions };
}
