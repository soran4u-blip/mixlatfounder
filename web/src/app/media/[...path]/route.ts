import { readFile } from "@/lib/uploads";

/** Serves only re-encoded public images (logos, media library). Private files such as pitch decks live outside public/. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const parts = (await ctx.params).path;
  if (parts.length !== 2 || !["logos", "media"].includes(parts[0]) || !/^[a-f0-9]{32}\.webp$/.test(parts[1])) {
    return new Response("Not found", { status: 404 });
  }
  const buf = await readFile(`public/${parts[0]}/${parts[1]}`).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "image/webp",
      // File names are random and never reused, so the file can be cached for good.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
