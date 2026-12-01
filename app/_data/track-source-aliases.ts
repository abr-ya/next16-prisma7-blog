"use server";

import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";
import { getTrackSourceAliasKey } from "@/lib/track-source-alias-key";
import { AuthorizationError, requireActionUser } from "@/lib/auth-utils";

// feature-161: the owner's display names for raw GPX source strings.
// feature-166: the management path. Every helper resolves the owner from the
// session — the client never sends an owner id — and every mutation keeps the
// owner in its `where` clause, so a row owned by somebody else is never
// reached rather than refused afterwards.
//
// The write is an upsert by `(owner, kind, normalizedKey)`: a second write for
// the same source updates the label instead of failing, which is also the
// inline rename semantics. `rawValue` keeps the original casing for display.

const RAW_VALUE_MAX_LENGTH = 120;
const LABEL_MAX_LENGTH = 60;

const sourceAliasListSelect = {
  id: true,
  kind: true,
  rawValue: true,
  label: true,
  createdAt: true,
} satisfies Prisma.TrackSourceAliasSelect;

export type TrackSourceAliasListItem = Prisma.TrackSourceAliasGetPayload<{
  select: typeof sourceAliasListSelect;
}>;

export type TrackSourceAliasKindValue = "APP" | "DEVICE";

export type TrackSourceAliasErrorCode = "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED";

export type TrackSourceAliasWriteResult =
  | { ok: true; alias: TrackSourceAliasListItem }
  | { ok: false; code: "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED"; message: string };

export type TrackSourceAliasDeleteResult =
  | { ok: true }
  | { ok: false; code: "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED"; message: string };

export type TrackSourceAliasValues = {
  kind: string | null | undefined;
  rawValue: string | null | undefined;
  label: string | null | undefined;
};

const getOwnerUserId = async () => {
  const user = await requireActionUser();

  return user.id;
};

const unauthorized = (): { ok: false; code: "UNAUTHORIZED"; message: string } => ({
  ok: false,
  code: "UNAUTHORIZED",
  message: "Authentication required",
});

const notFound = (): { ok: false; code: "NOT_FOUND"; message: string } => ({
  ok: false,
  code: "NOT_FOUND",
  message: "Source name not found",
});

const normalizeKind = (value: string | null | undefined) => {
  if (value === "APP" || value === "DEVICE") return { ok: true as const, kind: value };

  return { ok: false as const, message: "Source kind must be APP or DEVICE" };
};

const normalizeRawValue = (value: string | null | undefined) => {
  const rawValue = (value ?? "").trim();

  if (!rawValue) return { ok: false as const, message: "Source value is required" };
  if (rawValue.length > RAW_VALUE_MAX_LENGTH)
    return { ok: false as const, message: `Source value must be ${RAW_VALUE_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, rawValue };
};

const normalizeLabel = (value: string | null | undefined) => {
  const label = (value ?? "").trim();

  if (!label) return { ok: false as const, message: "Source name is required" };
  if (label.length > LABEL_MAX_LENGTH)
    return { ok: false as const, message: `Source name must be ${LABEL_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, label };
};

export const getOwnerSourceAliases = async (): Promise<TrackSourceAliasListItem[]> => {
  const actor = await requireActionUser();
  const { default: prisma } = await import("@/lib/prisma");

  return (await prisma.trackSourceAlias.findMany({
    where: { userId: actor.id },
    orderBy: [{ kind: "asc" }, { rawValue: "asc" }],
    select: sourceAliasListSelect,
  })) as TrackSourceAliasListItem[];
};

export const createTrackSourceAlias = async (values: TrackSourceAliasValues): Promise<TrackSourceAliasWriteResult> => {
  try {
    const userId = await getOwnerUserId();
    const kind = normalizeKind(values.kind);

    if (!kind.ok) return { ok: false, code: "VALIDATION", message: kind.message };

    const rawValue = normalizeRawValue(values.rawValue);

    if (!rawValue.ok) return { ok: false, code: "VALIDATION", message: rawValue.message };

    const label = normalizeLabel(values.label);

    if (!label.ok) return { ok: false, code: "VALIDATION", message: label.message };

    const { default: prisma } = await import("@/lib/prisma");
    const alias = await prisma.trackSourceAlias.upsert({
      where: {
        userId_kind_rawKey: {
          userId,
          kind: kind.kind,
          rawKey: getTrackSourceAliasKey(rawValue.rawValue),
        },
      },
      create: {
        userId,
        kind: kind.kind,
        rawValue: rawValue.rawValue,
        rawKey: getTrackSourceAliasKey(rawValue.rawValue),
        label: label.label,
      },
      update: {
        label: label.label,
      },
      select: sourceAliasListSelect,
    });

    revalidatePath("/my/source-aliases");

    return { ok: true, alias };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const updateTrackSourceAlias = async ({
  id,
  label: labelValue,
}: {
  id: string | null | undefined;
  label: string | null | undefined;
}): Promise<TrackSourceAliasWriteResult> => {
  try {
    const userId = await getOwnerUserId();
    const itemId = (id ?? "").trim();

    if (!itemId) return { ok: false, code: "VALIDATION", message: "Source name id is required" };

    const label = normalizeLabel(labelValue);

    if (!label.ok) return { ok: false, code: "VALIDATION", message: label.message };

    const { default: prisma } = await import("@/lib/prisma");
    const existing = await prisma.trackSourceAlias.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });

    if (!existing) return notFound();

    const alias = await prisma.trackSourceAlias.update({
      where: { id: existing.id },
      data: { label: label.label },
      select: sourceAliasListSelect,
    });

    revalidatePath("/my/source-aliases");

    return { ok: true, alias };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const deleteTrackSourceAlias = async (id: string | null | undefined): Promise<TrackSourceAliasDeleteResult> => {
  try {
    const userId = await getOwnerUserId();
    const itemId = (id ?? "").trim();

    if (!itemId) return { ok: false, code: "VALIDATION", message: "Source name id is required" };

    const { default: prisma } = await import("@/lib/prisma");
    const result = await prisma.trackSourceAlias.deleteMany({
      where: { id: itemId, userId },
    });

    if (result.count === 0) return notFound();

    revalidatePath("/my/source-aliases");

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};
