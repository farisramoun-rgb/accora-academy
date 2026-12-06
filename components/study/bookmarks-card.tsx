import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookmarkIcon } from "lucide-react";

export interface BookmarkItem {
  id: string;
  topicId: string;
  topicSlug: string;
  chapterId: string;
  chapterSlug: string;
  title: string;
}

export function BookmarksCard({ bookmarks }: { bookmarks: BookmarkItem[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Bookmarks</CardTitle>
      </CardHeader>
      <CardContent>
        {bookmarks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Bookmark topics from Course Content to find them here.
          </p>
        ) : (
          <div className="space-y-2">
            {bookmarks.map((b) => (
              <Link
                key={b.id}
                href={`/study/${b.chapterSlug}/${b.topicSlug}`}
                className="flex items-center gap-2 rounded-lg p-2 text-sm transition-colors hover:bg-muted/50"
              >
                <BookmarkIcon className="h-4 w-4 shrink-0 fill-primary text-primary" />
                <span className="truncate">{b.title}</span>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
