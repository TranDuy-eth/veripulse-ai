import { withCache } from "../cache";
import type { CommunitySignal } from "../types";

export async function runPulseIntelAgent(query: string): Promise<{
  signals: CommunitySignal[];
  toolCalls: string[];
}> {
  const cleaned = query.trim() || "node security";
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleaned)}&tags=story&hitsPerPage=8`;

  const signals = await withCache(`hn:pulse:${cleaned}`, 120_000, async () => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HN Algolia HTTP ${res.status}`);
    const json = (await res.json()) as {
      hits?: Array<{
        objectID?: string;
        title?: string;
        url?: string;
        author?: string;
        points?: number;
        num_comments?: number;
        created_at?: string;
      }>;
    };

    return (json.hits ?? [])
      .filter((h) => h.title)
      .slice(0, 6)
      .map((h): CommunitySignal => {
        const title = h.title ?? "Untitled";
        const lower = title.toLowerCase();
        const category: CommunitySignal["category"] =
          /cve|vulnerab|exploit|breach|security|incident|critical|bug/.test(lower)
            ? "SECURITY_ALERT"
            : /release|v\d|launch|announce|2\.0|4\.0|5\.0/.test(lower)
            ? "RELEASE"
            : "DISCUSSION";

        return {
          objectId: h.objectID ?? String(Math.random()),
          title,
          url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
          author: h.author ?? "community",
          points: Number(h.points ?? 0),
          comments: Number(h.num_comments ?? 0),
          createdAt: h.created_at ?? new Date().toISOString(),
          category,
        };
      });
  });

  return {
    signals,
    toolCalls: [`GET https://hn.algolia.com/api/v1/search?query=${cleaned}`],
  };
}
