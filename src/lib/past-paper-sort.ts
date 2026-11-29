export type SessionGroup<T> = {
  session: string;
  papers: T[];
};

type SortablePastPaper = {
  year: number;
  session?: string | null;
  paperCode?: string | null;
  title?: string | null;
  slug?: string | null;
};

/**
 * Normalize session label into canonical display name & sort rank.
 * Sequence of Time:
 *   1. May/June
 *   2. February/March
 *   3. October/November
 *   4. Any other session (alphabetical)
 */
export function getSessionMeta(rawSession: string | null | undefined): {
  label: string;
  rank: number;
} {
  const trimmed = (rawSession ?? "").trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.includes("may") ||
    lower.includes("june") ||
    lower === "summer" ||
    lower === "s"
  ) {
    return { label: "May/June", rank: 1 };
  }

  if (
    lower.includes("feb") ||
    lower.includes("march") ||
    lower === "fm"
  ) {
    return { label: "February/March", rank: 2 };
  }

  if (
    lower.includes("oct") ||
    lower.includes("nov") ||
    lower === "winter" ||
    lower === "w"
  ) {
    return { label: "October/November", rank: 3 };
  }

  return { label: trimmed || "Other", rank: 4 };
}

/**
 * Extract primary paper number (1, 2, 3, 4, 5...) for Sequence of Paper.
 */
export function extractPaperNumber(paper: SortablePastPaper): number {
  const code = String(paper.paperCode ?? "").trim();
  const title = String(paper.title ?? "").trim();

  // Explicit "Paper 2", "PAPER_2", "P2"
  const codeExplicit =
    code.match(/\bpaper[-_\s]*(\d+)\b/i) ||
    code.match(/^p(\d)$/i) ||
    code.match(/^(\d)$/);
  if (codeExplicit) {
    return Number.parseInt(codeExplicit[1], 10);
  }

  // Two-digit Cambridge code like "P21" -> paper 2
  const codeTwoDigit = code.match(/^p(\d)\d$/i);
  if (codeTwoDigit) {
    return Number.parseInt(codeTwoDigit[1], 10);
  }

  // Fallback to title e.g. "May/June 2023 Paper 2"
  const titleExplicit = title.match(/\bpaper[-_\s]*(\d+)\b/i);
  if (titleExplicit) {
    return Number.parseInt(titleExplicit[1], 10);
  }

  // Any leading number in paperCode
  const anyNum = code.match(/(\d+)/);
  if (anyNum) {
    return Number.parseInt(anyNum[1], 10);
  }

  return Number.MAX_SAFE_INTEGER;
}

/**
 * Extract variant number (e.g. V11 -> 11, Variant 21 -> 21) for tie-breaking within a paper.
 */
export function extractVariantNumber(paper: SortablePastPaper): number {
  const combined = `${paper.title ?? ""} ${paper.paperCode ?? ""} ${paper.slug ?? ""}`;
  const vMatch =
    combined.match(/\bvariant[-_\s]*(\d+)\b/i) ||
    combined.match(/(?:^|[_\-\s])v(\d{1,3})\b/i);
  if (vMatch) {
    return Number.parseInt(vMatch[1], 10);
  }
  return Number.MAX_SAFE_INTEGER;
}

export function comparePastPapers<T extends SortablePastPaper>(a: T, b: T): number {
  // 1. Year descending (latest first)
  if (a.year !== b.year) return b.year - a.year;

  // 2. Session sequence: May/June -> February/March -> October/November -> Other
  const sa = getSessionMeta(a.session);
  const sb = getSessionMeta(b.session);
  if (sa.rank !== sb.rank) return sa.rank - sb.rank;
  if (sa.label !== sb.label) {
    return sa.label.localeCompare(sb.label, undefined, { sensitivity: "base" });
  }

  // 3. Paper number ascending (Paper-1, Paper-2, Paper-3, Paper-4, Paper-5...)
  const pa = extractPaperNumber(a);
  const pb = extractPaperNumber(b);
  if (pa !== pb) return pa - pb;

  // 4. Variant number ascending (V11, V12, V21, V22...)
  const va = extractVariantNumber(a);
  const vb = extractVariantNumber(b);
  if (va !== vb) return va - vb;

  // 5. Natural title / paperCode sort
  const ta = (a.title ?? a.paperCode ?? "").trim();
  const tb = (b.title ?? b.paperCode ?? "").trim();
  return ta.localeCompare(tb, undefined, { numeric: true, sensitivity: "base" });
}

export function groupPastPapersBySession<T extends SortablePastPaper>(
  papers: T[]
): SessionGroup<T>[] {
  const sorted = [...papers].sort(comparePastPapers);
  const map = new Map<string, { rank: number; papers: T[] }>();

  for (const paper of sorted) {
    const meta = getSessionMeta(paper.session);
    const existing = map.get(meta.label);
    if (existing) {
      existing.papers.push(paper);
    } else {
      map.set(meta.label, { rank: meta.rank, papers: [paper] });
    }
  }

  return [...map.entries()]
    .sort((a, b) => {
      if (a[1].rank !== b[1].rank) return a[1].rank - b[1].rank;
      return a[0].localeCompare(b[0], undefined, { sensitivity: "base" });
    })
    .map(([session, entry]) => ({
      session,
      papers: entry.papers,
    }));
}

export function formatPaperCodeLabel(paperCode: string | null | undefined): string {
  const raw = (paperCode ?? "").trim();
  if (!raw) return "";
  const m = raw.match(/^p(\d+)$/i);
  if (m) return `Paper ${m[1]}`;
  return raw;
}
