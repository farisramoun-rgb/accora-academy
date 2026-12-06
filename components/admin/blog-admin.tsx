"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { Plus, Pencil, Trash2, Eye, EyeOff, Star } from "lucide-react";
import { CATEGORY_META, BLOG_CATEGORIES } from "@/components/blog/category";
import type { BlogCategory } from "@prisma/client";

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  featured: boolean;
  published: boolean;
  publishedAt: string | null;
  readMinutes: number;
  authorName: string;
}

type DraftKey = "new" | string;

interface Draft {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  authorName: string;
}

const emptyDraft: Draft = { slug: "", title: "", excerpt: "", content: "", category: "CPA", authorName: "Accora Team" };

function slugify(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function BlogAdmin() {
  const [items, setItems] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DraftKey | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/blog");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load");
      setItems(json.data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load once on mount; state is only set after the awaited fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const startNew = () => {
    setEditing("new");
    setDraft(emptyDraft);
    setSlugTouched(false);
  };

  const startEdit = (p: BlogPost) => {
    setEditing(p.id);
    setDraft({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      content: p.content,
      category: p.category,
      authorName: p.authorName,
    });
    setSlugTouched(true);
  };

  const cancel = () => {
    setEditing(null);
    setDraft(emptyDraft);
  };

  const handleTitleChange = (title: string) => {
    setDraft((d) => ({ ...d, title, slug: slugTouched ? d.slug : slugify(title) }));
  };

  const save = async () => {
    if (!draft.slug.trim() || !draft.title.trim() || !draft.excerpt.trim() || !draft.content.trim()) {
      toast.error("Slug, title, excerpt, and content are required");
      return;
    }
    setSaving(true);
    try {
      const isNew = editing === "new";
      const res = await fetch(isNew ? "/api/admin/blog" : `/api/admin/blog/${editing}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save");
      toast.success(isNew ? "Post created" : "Post saved");
      cancel();
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const patch = async (id: string, data: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/admin/blog/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const remove = async (p: BlogPost) => {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/blog/${p.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to delete");
      toast.success("Post deleted");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  if (loading) return <Loading />;

  const form = (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={draft.title} onChange={(e) => handleTitleChange(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Slug</Label>
            <Input
              value={draft.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setDraft({ ...draft, slug: e.target.value });
              }}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={draft.category} onValueChange={(v) => v && setDraft({ ...draft, category: v as BlogCategory })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BLOG_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Author name</Label>
            <Input value={draft.authorName} onChange={(e) => setDraft({ ...draft, authorName: e.target.value })} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Excerpt</Label>
          <Textarea value={draft.excerpt} rows={2} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} />
        </div>

        <div className="space-y-1.5">
          <Label>Content (Markdown)</Label>
          <MarkdownEditor value={draft.content} onChange={(v) => setDraft({ ...draft, content: v })} rows={14} />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={cancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Blog" description="Posts are hidden from the public blog until published.">
        {editing !== "new" && (
          <Button onClick={startNew}>
            <Plus className="mr-1 h-4 w-4" />
            New post
          </Button>
        )}
      </PageHeader>

      {editing === "new" && form}

      {items.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted-foreground">No posts yet.</p>
      )}

      <div className="space-y-3">
        {items.map((p) =>
          editing === p.id ? (
            <div key={p.id}>{form}</div>
          ) : (
            <Card key={p.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    {p.title}
                    <Badge variant="secondary">{CATEGORY_META[p.category].label}</Badge>
                    {p.published ? <Badge>Published</Badge> : <Badge variant="outline">Draft</Badge>}
                    {p.featured && (
                      <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                        <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
                        Featured
                      </span>
                    )}
                  </CardTitle>
                  <p className="truncate text-sm text-muted-foreground">
                    /blog/{p.slug} &middot; {p.readMinutes} min read
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                  <Button
                    size="sm"
                    variant={p.featured ? "secondary" : "outline"}
                    onClick={() => patch(p.id, { featured: !p.featured })}
                  >
                    <Star className="mr-1 h-3.5 w-3.5" />
                    {p.featured ? "Unfeature" : "Feature"}
                  </Button>
                  <Button
                    size="sm"
                    variant={p.published ? "outline" : "default"}
                    onClick={() => patch(p.id, { published: !p.published })}
                  >
                    {p.published ? (
                      <>
                        <EyeOff className="mr-1 h-3.5 w-3.5" />
                        Unpublish
                      </>
                    ) : (
                      <>
                        <Eye className="mr-1 h-3.5 w-3.5" />
                        Publish
                      </>
                    )}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => startEdit(p)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label="Delete">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
