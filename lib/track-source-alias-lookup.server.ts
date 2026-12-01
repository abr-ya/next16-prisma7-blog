import "server-only";

import prisma from "@/lib/prisma";
import { getTrackSourceAliasKey } from "@/lib/track-source-alias-key";

// feature-166: the read-time half of the source-aliases feature. The lookup is
// built only for the track owner's id — the caller decides whether the viewer
// is the owner — and stays server-side. It is deliberately not exported from
// the "use server" data module, where every export becomes a callable action.

export type TrackSourceAliasKindValue = "APP" | "DEVICE";

export type TrackSourceAliasLookup = Record<TrackSourceAliasKindValue, Map<string, string>>;

export const getTrackSourceAliasLookup = async (userId: string): Promise<TrackSourceAliasLookup> => {
  const rows = (await prisma.trackSourceAlias.findMany({
    where: { userId },
    select: { kind: true, rawKey: true, label: true },
  })) as Array<{ kind: TrackSourceAliasKindValue; rawKey: string; label: string }>;

  const lookup: TrackSourceAliasLookup = {
    APP: new Map<string, string>(),
    DEVICE: new Map<string, string>(),
  };

  for (const row of rows) {
    lookup[row.kind].set(row.rawKey, row.label);
  }

  return lookup;
};

export const resolveTrackSourceAliasLabel = ({
  lookup,
  kind,
  rawValue,
}: {
  lookup: TrackSourceAliasLookup | null | undefined;
  kind: TrackSourceAliasKindValue;
  rawValue: string | null | undefined;
}) => {
  const value = (rawValue ?? "").trim();

  if (!lookup || !value) return null;

  return lookup[kind].get(getTrackSourceAliasKey(value)) ?? null;
};
