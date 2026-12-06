"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Search, Menu, X, Award, BookOpen, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProfileMenu } from "@/components/dashboard/profile-menu";

interface SearchResults {
  topics: { id: string; slug: string; title: string; chapterId: string; chapterSlug: string; context: string }[];
  certifications: { id: string; name: string; slug: string }[];
  examTemplates: { id: string; title: string; context: string | null }[];
}

const EMPTY_RESULTS: SearchResults = { topics: [], certifications: [], examTemplates: [] };

export function Topbar() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [searching, setSearching] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => setUnreadCount((data.data ?? []).filter((n: { read: boolean }) => !n.read).length))
      .catch(() => {});
  }, []);

  // Debounced live search — waits 250ms after typing stops before hitting /api/search, and
  // ignores anything shorter than 2 characters (matches the API route's own floor).
  useEffect(() => {
    const trimmed = query.trim();
    // Nothing to fetch — stale results/searching state is harmless since showDropdown (gated
    // on the same length check) already hides the dropdown that would render them.
    if (trimmed.length < 2) return;

    let cancelled = false;
    const handle = setTimeout(() => {
      setSearching(true);
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!cancelled) setResults(json?.data ?? EMPTY_RESULTS);
        })
        .catch(() => {
          if (!cancelled) setResults(EMPTY_RESULTS);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query]);

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    setResults(EMPTY_RESULTS);
  }

  const hasResults = results.topics.length > 0 || results.certifications.length > 0 || results.examTemplates.length > 0;
  const showDropdown = searchOpen && query.trim().length >= 2;

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background/95 backdrop-blur px-4 lg:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      <div className="flex flex-1 justify-center">
        {searchOpen ? (
          <div className="relative w-full max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search courses, topics, exams..."
              className="pl-9"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onBlur={closeSearch}
              onKeyDown={(e) => e.key === "Escape" && closeSearch()}
            />

            {/* Links use onMouseDown+preventDefault so the input never blurs before the click
                registers — otherwise onBlur above would close the dropdown first. */}
            {showDropdown && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md">
                {searching && <p className="px-3 py-2 text-sm text-muted-foreground">Searching...</p>}
                {!searching && !hasResults && (
                  <p className="px-3 py-2 text-sm text-muted-foreground">No results for &ldquo;{query}&rdquo;</p>
                )}

                {!searching && results.certifications.length > 0 && (
                  <div className="py-1">
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground">Certifications</p>
                    {results.certifications.map((c) => (
                      <Link
                        key={c.id}
                        href={`/certifications/${c.slug}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={closeSearch}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                      >
                        <Award className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {c.name}
                      </Link>
                    ))}
                  </div>
                )}

                {!searching && results.topics.length > 0 && (
                  <div className="py-1">
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground">Topics</p>
                    {results.topics.map((t) => (
                      <Link
                        key={t.id}
                        href={`/study/${t.chapterSlug}/${t.slug}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={closeSearch}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                      >
                        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate">{t.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{t.context}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {!searching && results.examTemplates.length > 0 && (
                  <div className="py-1">
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground">Mock Exams</p>
                    {results.examTemplates.map((e) => (
                      <Link
                        key={e.id}
                        href="/exams/templates"
                        onMouseDown={(ev) => ev.preventDefault()}
                        onClick={closeSearch}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate">{e.title}</span>
                        {e.context && <span className="shrink-0 text-xs text-muted-foreground">{e.context}</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <Button
            variant="outline"
            className="hidden w-full max-w-xl gap-2 text-muted-foreground sm:flex"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="h-4 w-4" />
            <span>Search...</span>
            <kbd className="ml-auto rounded border bg-muted px-1.5 text-xs font-mono">
              ⌘K
            </kbd>
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild className="relative">
          <Link href="/notifications">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
        </Button>
        <ProfileMenu />
      </div>
    </header>
  );
}
