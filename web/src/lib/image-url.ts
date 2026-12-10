/** Public URL for a stored public image key ("public/logos/abc.webp" → "/media/logos/abc.webp"). */
export const imageUrl = (key: string | null | undefined) => (key ? `/media/${key.replace(/^public\//, "")}` : null);
