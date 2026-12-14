"use client"; // Replaces the root layout when it fails, so it brings its own document and styles.

/** Last-resort error screen (the site layout itself failed). Bilingual because the language may be unknown. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#f4f2e7", color: "#131313", fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", padding: 24 }}>
        <title>Something went wrong · Mixlat</title>
        <main style={{ maxWidth: "24rem", textAlign: "center" }}>
          <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#474744", lineHeight: 1.55, margin: "0 0 6px" }}>Mixlat couldn&apos;t load. Please try again in a moment.</p>
          <p lang="ar" dir="rtl" style={{ color: "#474744", lineHeight: 1.7, margin: 0, fontSize: 17 }}>تعذّر تحميل ميكسلات. يُرجى المحاولة مجددًا بعد قليل.</p>
          {digest && <p style={{ marginTop: 12, fontSize: 12, color: "#66655e" }}>Code: <code>{digest}</code></p>}
          <button type="button" onClick={() => retry()} style={{ marginTop: 20, minHeight: 44, padding: "0 24px", border: 0, borderRadius: 999, background: "#131313", color: "#f4f2e7", font: "inherit", fontWeight: 600 }}>
            Try again · حاول مجددًا
          </button>
        </main>
      </body>
    </html>
  );
}
