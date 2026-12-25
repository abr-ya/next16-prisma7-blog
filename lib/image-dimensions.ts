// feature-168: best-effort pixel dimensions for an uploaded image asset. The
// URL is the provider copy of the file the upload route just accepted; an
// unreadable image or a failed fetch yields nulls and never blocks the record.

export type ImageDimensions = {
  width: number | null;
  height: number | null;
};

export const readImageDimensions = async (url: string): Promise<ImageDimensions> => {
  try {
    const response = await fetch(url);

    if (!response.ok) return { width: null, height: null };

    const buffer = Buffer.from(await response.arrayBuffer());
    const { default: sharp } = await import("sharp");
    const metadata = await sharp(buffer).metadata();

    return { width: metadata.width ?? null, height: metadata.height ?? null };
  } catch {
    return { width: null, height: null };
  }
};
