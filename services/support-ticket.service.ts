import { prisma } from "@/lib/prisma";
import type { TicketCategory, TicketStatus, TicketPriority } from "@prisma/client";

export async function listUserTickets(userId: string) {
  return prisma.supportTicket.findMany({
    where: { userId },
    include: {
      replies: { where: { isInternal: false }, orderBy: { createdAt: "asc" } },
      assignedAgent: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getUserTicket(userId: string, ticketId: string) {
  return prisma.supportTicket.findFirst({
    where: { id: ticketId, userId },
    include: {
      replies: { where: { isInternal: false }, orderBy: { createdAt: "asc" } },
      assignedAgent: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function createTicket(input: {
  userId: string;
  subject: string;
  message: string;
  category: TicketCategory;
  priority?: TicketPriority;
}) {
  return prisma.supportTicket.create({
    data: {
      userId: input.userId,
      subject: input.subject,
      message: input.message,
      category: input.category,
      priority: input.priority ?? "NORMAL",
    },
  });
}

export async function addReply(input: {
  ticketId: string;
  authorId: string;
  authorName?: string | null;
  isStaff: boolean;
  isInternal?: boolean;
  message: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: input.ticketId } });
  const nextStatus = input.isStaff
    ? "IN_PROGRESS"
    : ticket?.status === "RESOLVED"
      ? "OPEN"
      : undefined;

  const [reply] = await prisma.$transaction([
    prisma.supportTicketReply.create({
      data: {
        ticketId: input.ticketId,
        authorId: input.authorId,
        authorName: input.authorName ?? undefined,
        isStaff: input.isStaff,
        isInternal: input.isInternal ?? false,
        message: input.message,
      },
    }),
    prisma.supportTicket.update({
      where: { id: input.ticketId },
      data: nextStatus ? { status: nextStatus } : {},
    }),
  ]);
  return reply;
}

// ---------- Admin ----------

export async function listAllTickets(filters: { status?: TicketStatus; search?: string } = {}) {
  return prisma.supportTicket.findMany({
    where: {
      status: filters.status,
      OR: filters.search
        ? [
            { subject: { contains: filters.search, mode: "insensitive" } },
            { user: { email: { contains: filters.search, mode: "insensitive" } } },
            { user: { name: { contains: filters.search, mode: "insensitive" } } },
          ]
        : undefined,
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      assignedAgent: { select: { id: true, name: true, email: true } },
      replies: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus, priority?: TicketPriority) {
  return prisma.supportTicket.update({
    where: { id: ticketId },
    data: { status, priority },
  });
}

export async function assignAgent(ticketId: string, agentId: string | null) {
  return prisma.supportTicket.update({
    where: { id: ticketId },
    data: { assignedAgentId: agentId },
  });
}

export async function listSupportAgents() {
  return prisma.user.findMany({
    where: { role: { in: ["ADMIN", "EDITOR", "SUPPORT"] } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}
