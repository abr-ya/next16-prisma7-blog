import { getYouTubeVideoId } from "@/lib/video-providers/youtube";

// feature-162: the identity of a saved item. One capture is identified by a
// persisted, namespaced key rather than by the URL text, so the variants an
// owner produces by copying a link from a browser, an app, or a newsletter all
// collapse into one row. The key is stored, not derived at read time: a later
// rule fix must not silently rewrite rows the owner already captured.

export type SavedItemKeyType = "GENERIC" | "VIDEO";

export type SavedItemKey = {
  key: string;
  type: SavedItemKeyType;
};

// `si` is YouTube's share tag; the rest are the campaign tags a copied link
// carries. Everything else in the query string is meaningful and is kept in
// its original order, because sorting some query strings changes the resource.
const TRACKING_PARAMETER_NAMES = new Set(["si", "fbclid", "gclid"]);

const isTrackingParameter = (name: string) => name.startsWith("utm_") || TRACKING_PARAMETER_NAMES.has(name);

export const getSavedItemKey = (value: string | null | undefined): SavedItemKey | null => {
  const rawValue = (value ?? "").trim();

  if (!rawValue) return null;

  // A YouTube link is identified by its video id, so every form the parser
  // understands — watch, youtu.be, shorts, embed — produces the same key.
  const youTubeVideoId = getYouTubeVideoId(rawValue);

  if (youTubeVideoId) return { key: `youtube:${youTubeVideoId}`, type: "VIDEO" };

  let url: URL;

  try {
    url = new URL(rawValue);
  } catch {
    return null;
  }

  // Only a real web address may be stored: a `javascript:` or `data:` value
  // would otherwise be renderable in the list.
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  // `url.host` keeps a non-default port and already drops the default one.
  const host = url.host.toLowerCase().replace(/^www\./, "");

  if (!host) return null;

  const path = url.pathname.replace(/\/+$/, "");

  const query = Array.from(url.searchParams.entries())
    .filter(([name]) => !isTrackingParameter(name))
    .map(([name, entryValue]) => `${encodeURIComponent(name)}=${encodeURIComponent(entryValue)}`)
    .join("&");

  return {
    key: `url:${host}${path}${query ? `?${query}` : ""}`,
    type: "GENERIC",
  };
};
