import Image from "next/image";
import { type Locale, pick } from "@/lib/i18n";
import { imageUrl } from "@/lib/image-url";

/** Partner logo (re-encoded WebP) or a text tile with the name when no logo is uploaded. */
export function PartnerLogo({ p, lang, size = "md" }: { p: { name_en: string; name_ar: string | null; logo: string | null }; lang: Locale; size?: "md" | "lg" }) {
  const src = imageUrl(p.logo);
  const box = size === "lg" ? "h-20 w-32" : "h-14 w-20";
  if (src) {
    return <Image src={src} alt="" width={size === "lg" ? 128 : 80} height={size === "lg" ? 80 : 56} unoptimized className={`${box} shrink-0 rounded-md border border-outline bg-white object-contain p-xs`} />;
  }
  return (
    <span className={`${box} flex shrink-0 items-center justify-center rounded-md border border-outline bg-panel p-xs text-center font-headline text-label-md leading-tight`} aria-hidden>
      {pick(p, "name", lang)}
    </span>
  );
}
