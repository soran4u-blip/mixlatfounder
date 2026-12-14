import Link from "next/link";
import { Bookmark } from "lucide-react";
import { toggleBookmarkAction } from "@/lib/actions";
import { getDictionary, type Locale } from "@/lib/i18n";

export function BookmarkButton({
  lang,
  targetType,
  targetId,
  bookmarked,
  backTo,
  signedIn,
  compact = false,
  labels,
}: {
  lang: Locale;
  targetType: "startup" | "event" | "opportunity";
  targetId: number;
  bookmarked: boolean;
  backTo: string;
  signedIn: boolean;
  compact?: boolean;
  /** Optional wording, e.g. "Save to watchlist" in the investor portal. */
  labels?: { save: string; saved: string };
}) {
  const t = labels ?? getDictionary(lang).bookmarks;
  const cls = compact
    ? `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 font-headline text-label-md transition-colors ${
        bookmarked
          ? "border-coral-border bg-coral-tint text-coral-text"
          : "border-outline bg-surface text-on-surface-muted hover:border-outline-strong hover:text-on-surface"
      }`
    : `btn-ghost ${bookmarked ? "border-coral-border bg-coral-tint text-coral-text" : ""}`;

  if (!signedIn) {
    return (
      <Link href={`/${lang}/login?next=${encodeURIComponent(backTo)}`} className={cls} title={t.save}>
        <Bookmark className="size-4" aria-hidden />
        <span>{t.save}</span>
      </Link>
    );
  }

  return (
    <form action={toggleBookmarkAction}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="target_type" value={targetType} />
      <input type="hidden" name="target_id" value={targetId} />
      <input type="hidden" name="back" value={backTo} />
      <button type="submit" aria-pressed={bookmarked} className={cls} title={bookmarked ? t.saved : t.save}>
        <Bookmark className={`size-4 ${bookmarked ? "fill-current" : ""}`} aria-hidden />
        <span>{bookmarked ? t.saved : t.save}</span>
      </button>
    </form>
  );
}
