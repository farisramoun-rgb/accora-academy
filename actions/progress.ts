"use server";

import { auth } from "@/lib/auth";
import { getUserStats, getRecentActivity, getUserAchievements, checkAndAwardAchievements } from "@/services/progress.service";
import { getCertifications, getUserProgress, updateStudyProgress, getBookmarks, toggleBookmark, getNotes, createNote, updateNote, deleteNote } from "@/services/study.service";

export async function getDashboardStats() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const [stats, activity, achievements] = await Promise.all([
      getUserStats(session.user.id),
      getRecentActivity(session.user.id),
      getUserAchievements(session.user.id),
    ]);

    return { data: { stats, activity, achievements } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch stats" };
  }
}

export async function getProgressData() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const [stats, progress, achievements] = await Promise.all([
      getUserStats(session.user.id),
      getUserProgress(session.user.id),
      getUserAchievements(session.user.id),
    ]);

    return { data: { stats, progress, achievements } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch progress" };
  }
}

export async function getAllCertifications() {
  try {
    const certifications = await getCertifications();
    return { data: certifications };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch certifications" };
  }
}

export async function updateTopicProgress(
  topicId: string,
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "MASTERED",
  timeSpent?: number
) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    await updateStudyProgress(session.user.id, topicId, status, timeSpent);
    await checkAndAwardAchievements(session.user.id);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update progress" };
  }
}

export async function getUserBookmarks() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const bookmarks = await getBookmarks(session.user.id);
    return { data: bookmarks };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch bookmarks" };
  }
}

export async function toggleBookmarkAction(topicId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const added = await toggleBookmark(session.user.id, topicId);
    return { data: { added } };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to toggle bookmark" };
  }
}

export async function getUserNotes(topicId?: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const notes = await getNotes(session.user.id, topicId);
    return { data: notes };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch notes" };
  }
}

export async function createNoteAction(data: {
  title: string;
  content: string;
  topicId?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const note = await createNote(session.user.id, data);
    return { data: note };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create note" };
  }
}

export async function updateNoteAction(
  noteId: string,
  data: { title?: string; content?: string }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    await updateNote(noteId, session.user.id, data);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update note" };
  }
}

export async function deleteNoteAction(noteId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    await deleteNote(noteId, session.user.id);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete note" };
  }
}
