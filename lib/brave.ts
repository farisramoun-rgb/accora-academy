/** Brave Search API client.
 *
 *  Powers the AI tutor's "search the web when a question falls outside the course content"
 *  fallback (the agent-facing `web_search` tool in the chat loop). Uses the Brave Web Search
 *  API key from `BRAVE_SEARCH_API_KEY` — no other vendor, no SDK. */

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

/** Brave occasionally needs its operators spelled out; keep the query as the agent crafted it. */
const BRAVE_ENDPOINT = "https://api.search.brave.com/res/v1/web/search";

export function hasBraveSearch(): boolean {
  return !!process.env.BRAVE_SEARCH_API_KEY;
}

export async function braveWebSearch(query: string, count: number = 5): Promise<WebSearchResult[]> {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) {
    throw new Error("Web search is not configured (missing BRAVE_SEARCH_API_KEY).");
  }

  const url = new URL(BRAVE_ENDPOINT);
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(Math.min(Math.max(count, 1), 10)));
  // Sites with minimal dynamic content get the safer text profile so descriptions survive.
  url.searchParams.set("safesearch", "off");

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": apiKey,
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = response.status === 401 || response.status === 403
      ? "Brave Search rejected the API key"
      : response.status === 429
      ? "Brave Search rate limit reached"
      : `Brave Search request failed (${response.status})`;
    throw new Error(detail);
  }

  const payload = (await response.json()) as {
    web?: { results?: { title?: string; url?: string; description?: string }[] };
  };

  return (payload.web?.results ?? [])
    .filter((result) => result.url)
    .slice(0, count)
    .map((result) => ({
      title: result.title?.replace(/<[^>]+>/g, "") ?? result.url ?? "Untitled result",
      url: result.url!,
      snippet: result.description?.replace(/<[^>]+>/g, "") ?? "",
    }));
}
