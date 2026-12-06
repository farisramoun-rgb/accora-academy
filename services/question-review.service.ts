import { prisma } from "@/lib/prisma";

export async function flagQuestion(userId: string, questionId: string, note?: string) {
  return prisma.flaggedQuestion.upsert({
    where: { userId_questionId: { userId, questionId } },
    update: { note },
    create: { userId, questionId, note },
  });
}

export async function unflagQuestion(userId: string, questionId: string) {
  await prisma.flaggedQuestion.deleteMany({ where: { userId, questionId } });
}

export async function getFlaggedQuestions(userId: string) {
  return prisma.flaggedQuestion.findMany({
    where: { userId },
    include: {
      question: {
        include: {
          topic: { select: { id: true, title: true } },
          certification: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getQuestionHistory(userId: string) {
  return prisma.questionAttempt.findMany({
    where: { userId },
    include: {
      question: {
        include: {
          topic: { select: { id: true, title: true } },
          certification: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { answeredAt: "desc" },
    take: 200,
  });
}
