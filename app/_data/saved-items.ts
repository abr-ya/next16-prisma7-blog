"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import type { SavedItemType } from "@/generated/prisma/enums";
import { getSavedItemKey } from "@/lib/saved-item-key";
import { AuthorizationError, requireActionUser } from "@/lib/auth-utils";

// feature-162: the owner's private capture list. Every helper resolves the
// owner from the session — the client never sends an owner id — and every
// mutation reads its row with the owner in the `where` clause, so an item
// owned by somebody else is never reached rather than refused afterwards.
//
// Identity is the persisted `normalizedKey` (see `lib/saved-item-key.ts`).
// A duplicate is a typed outcome, not an exception: the caller is told which
// item already holds the link and no row is created or overwritten.

const TITLE_MAX_LENGTH = 200;
const URL_MAX_LENGTH = 2048;
const NOTE_MAX_LENGTH = 2000;
const CHANNEL_MAX_LENGTH = 120;

const savedItemListSelect = {
  id: true,
  title: true,
  url: true,
  note: true,
  type: true,
  typeMeta: true,
  imageFileAsset: {
    select: {
      id: true,
    },
  },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SavedItemSelect;

export type SavedItemListItem = Prisma.SavedItemGetPayload<{
  select: typeof savedItemListSelect;
}>;

export type SavedItemErrorCode = "VALIDATION" | "NOT_FOUND" | "DUPLICATE" | "UNAUTHORIZED";

export type SavedItemExistingItem = { id: string; title: string };

export type SavedItemSaveResult =
  | { ok: true; item: SavedItemListItem }
  | { ok: false; code: "DUPLICATE"; message: string; existing: SavedItemExistingItem }
  | { ok: false; code: "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED"; message: string };

export type SavedItemDeleteResult =
  | { ok: true }
  | { ok: false; code: "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED"; message: string };

export type SavedItemValues = {
  title?: string | null;
  url?: string | null;
  note?: string | null;
  // feature-165: omitted falls back to the URL-derived suggestion on create and
  // keeps the stored type on update; a provided value is the owner's decision.
  type?: SavedItemType | null;
  typeMeta?: unknown;
  // feature-164: omitted keeps the current image, null clears it, a string
  // names one of the owner's active PREVIEW_IMAGE assets.
  imageFileAssetId?: string | null;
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

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const normalizeTitle = (value: string | null | undefined) => {
  const title = (value ?? "").trim();

  if (!title) return { ok: false as const, message: "Title is required" };
  if (title.length > TITLE_MAX_LENGTH)
    return { ok: false as const, message: `Title must be ${TITLE_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, title };
};

const normalizeUrl = (value: string | null | undefined) => {
  const url = (value ?? "").trim();

  if (!url) return { ok: false as const, message: "URL is required" };
  if (url.length > URL_MAX_LENGTH)
    return { ok: false as const, message: `URL must be ${URL_MAX_LENGTH} characters or fewer` };

  const identity = getSavedItemKey(url);

  if (!identity) return { ok: false as const, message: "URL must be a valid http or https address" };

  return { ok: true as const, url, ...identity };
};

const normalizeNote = (value: string | null | undefined) => {
  const note = (value ?? "").trim();

  if (!note) return { ok: true as const, note: null };
  if (note.length > NOTE_MAX_LENGTH)
    return { ok: false as const, message: `Note must be ${NOTE_MAX_LENGTH} characters or fewer` };

  return { ok: true as const, note };
};

const savedItemTypeSchema = z.enum(["GENERIC", "VIDEO"]);

const videoTypeMetaSchema = z
  .object({
    channel: z.string().trim().max(CHANNEL_MAX_LENGTH).nullable().optional(),
  })
  .strict();

type ParsedTypeMeta = { ok: true; value: { channel: string | null } | null } | { ok: false; message: string };

const parseSavedItemType = (value: unknown): SavedItemType | null => {
  const parsed = savedItemTypeSchema.safeParse(value);

  return parsed.success ? parsed.data : null;
};

// feature-165: the type is the owner's decision, so a submitted value wins and
// an omitted one keeps what is stored. Metadata is validated against the type
// it will be stored under; a payload left over from the previous type is
// cleared by the caller instead of written under the new type.
const parseTypeMeta = (type: SavedItemType, value: unknown): ParsedTypeMeta => {
  if (value === null || value === undefined) return { ok: true, value: null };

  if (type === "GENERIC") return { ok: false, message: "Generic saved items carry no type metadata" };

  const parsed = videoTypeMetaSchema.safeParse(value);

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid video metadata" };
  }

  const channel = parsed.data.channel?.trim();

  return { ok: true, value: { channel: channel ? channel : null } };
};

const duplicate = (existing: SavedItemExistingItem): SavedItemSaveResult => ({
  ok: false,
  code: "DUPLICATE",
  message: `This link is already saved as "${existing.title}"`,
  existing,
});

// Newest first: the list doubles as the owner's inbox, so the last thing they
// captured is the first thing they see.
export const getOwnerSavedItems = async (): Promise<SavedItemListItem[]> => {
  const userId = await getOwnerUserId();
  const { default: prisma } = await import("@/lib/prisma");

  return prisma.savedItem.findMany({
    where: { userId },
    select: savedItemListSelect,
    orderBy: [{ createdAt: "desc" }],
  });
};

export const createSavedItem = async (values: SavedItemValues): Promise<SavedItemSaveResult> => {
  try {
    const userId = await getOwnerUserId();
    const title = normalizeTitle(values.title);

    if (!title.ok) return { ok: false, code: "VALIDATION", message: title.message };

    const url = normalizeUrl(values.url);

    if (!url.ok) return { ok: false, code: "VALIDATION", message: url.message };

    const note = normalizeNote(values.note);

    if (!note.ok) return { ok: false, code: "VALIDATION", message: note.message };

    // feature-165: an omitted type falls back to the suggestion the URL
    // produces; a submitted one is the owner's decision and wins.
    let type = url.type;

    if (values.type !== undefined && values.type !== null) {
      const requestedType = parseSavedItemType(values.type);

      if (!requestedType) return { ok: false, code: "VALIDATION", message: "Invalid saved item type" };

      type = requestedType;
    }

    const typeMeta = parseTypeMeta(type, values.typeMeta);

    if (!typeMeta.ok) return { ok: false, code: "VALIDATION", message: typeMeta.message };

    const { default: prisma } = await import("@/lib/prisma");
    const existing = await prisma.savedItem.findUnique({
      where: { userId_normalizedKey: { userId, normalizedKey: url.key } },
      select: { id: true, title: true },
    });

    if (existing) return duplicate(existing);

    try {
      const item = await prisma.savedItem.create({
        data: {
          title: title.title,
          url: url.url,
          note: note.note,
          normalizedKey: url.key,
          type,
          ...(typeMeta.value ? { typeMeta: typeMeta.value } : {}),
          userId,
        },
        select: savedItemListSelect,
      });

      revalidatePath("/my/saved");

      return { ok: true, item };
    } catch (error) {
      // A concurrent capture of the same link loses the race on the unique
      // constraint; it is still a duplicate, not a failure.
      if (!isUniqueConstraintError(error)) throw error;

      const racedExisting = await prisma.savedItem.findUnique({
        where: { userId_normalizedKey: { userId, normalizedKey: url.key } },
        select: { id: true, title: true },
      });

      return racedExisting
        ? duplicate(racedExisting)
        : { ok: false, code: "VALIDATION", message: "This link is already saved" };
    }
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const updateSavedItem = async ({
  id,
  ...values
}: SavedItemValues & { id?: string | null }): Promise<SavedItemSaveResult> => {
  try {
    const userId = await getOwnerUserId();
    const itemId = (id ?? "").trim();

    if (!itemId) return { ok: false, code: "VALIDATION", message: "Saved item id is required" };

    const { default: prisma } = await import("@/lib/prisma");
    const existingItem = await prisma.savedItem.findFirst({
      where: { id: itemId, userId },
      select: { id: true, type: true },
    });

    if (!existingItem) return { ok: false, code: "NOT_FOUND", message: "Saved item not found" };

    const title = normalizeTitle(values.title);

    if (!title.ok) return { ok: false, code: "VALIDATION", message: title.message };

    const url = normalizeUrl(values.url);

    if (!url.ok) return { ok: false, code: "VALIDATION", message: url.message };

    const note = normalizeNote(values.note);

    if (!note.ok) return { ok: false, code: "VALIDATION", message: note.message };

    // feature-165: an omitted type keeps the stored one; a provided value is
    // the owner's decision. A type change drops metadata that belonged to the
    // previous type rather than carrying stale keys forward.
    let type = existingItem.type;
    let typeChanged = false;

    if (values.type !== undefined && values.type !== null) {
      const requestedType = parseSavedItemType(values.type);

      if (!requestedType) return { ok: false, code: "VALIDATION", message: "Invalid saved item type" };

      typeChanged = requestedType !== existingItem.type;
      type = requestedType;
    }

    let typeMetaUpdate: Prisma.InputJsonObject | typeof Prisma.DbNull | undefined;

    if (values.typeMeta !== undefined) {
      const parsedMeta = parseTypeMeta(type, values.typeMeta);

      if (!parsedMeta.ok) {
        if (typeChanged) {
          typeMetaUpdate = Prisma.DbNull;
        } else {
          return { ok: false, code: "VALIDATION", message: parsedMeta.message };
        }
      } else {
        typeMetaUpdate = parsedMeta.value ?? Prisma.DbNull;
      }
    } else if (typeChanged) {
      typeMetaUpdate = Prisma.DbNull;
    }

    // The key is recomputed on every URL write. A collision is refused instead
    // of merged, and the edited row keeps its previous URL and key.
    const conflicting = await prisma.savedItem.findFirst({
      where: { userId, normalizedKey: url.key, NOT: { id: existingItem.id } },
      select: { id: true, title: true },
    });

    if (conflicting) return duplicate(conflicting);

    // feature-164: the image changes only when the caller sends the field.
    // A value must be one of the owner's active preview assets, so a crafted
    // id cannot point the row at somebody else's file.
    let nextImageFileAssetId: string | null | undefined;

    if (values.imageFileAssetId !== undefined) {
      const requestedImageFileAssetId = values.imageFileAssetId?.trim() ?? "";

      if (!requestedImageFileAssetId) {
        nextImageFileAssetId = null;
      } else {
        const imageFileAsset = await prisma.fileAsset.findFirst({
          where: {
            id: requestedImageFileAssetId,
            ownerUserId: userId,
            purpose: "PREVIEW_IMAGE",
            status: "ACTIVE",
          },
          select: { id: true },
        });

        if (!imageFileAsset) {
          return {
            ok: false,
            code: "VALIDATION",
            message: "Image must be one of your active preview images",
          };
        }

        nextImageFileAssetId = imageFileAsset.id;
      }
    }

    try {
      const item = await prisma.savedItem.update({
        where: { id: existingItem.id },
        data: {
          title: title.title,
          url: url.url,
          note: note.note,
          normalizedKey: url.key,
          type,
          ...(typeMetaUpdate !== undefined ? { typeMeta: typeMetaUpdate } : {}),
          ...(nextImageFileAssetId !== undefined ? { imageFileAssetId: nextImageFileAssetId } : {}),
        },
        select: savedItemListSelect,
      });

      revalidatePath("/my/saved");

      return { ok: true, item };
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;

      const racedExisting = await prisma.savedItem.findFirst({
        where: { userId, normalizedKey: url.key, NOT: { id: existingItem.id } },
        select: { id: true, title: true },
      });

      return racedExisting
        ? duplicate(racedExisting)
        : { ok: false, code: "VALIDATION", message: "This link is already saved" };
    }
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};

export const deleteSavedItem = async (id: string | null | undefined): Promise<SavedItemDeleteResult> => {
  try {
    const userId = await getOwnerUserId();
    const itemId = (id ?? "").trim();

    if (!itemId) return { ok: false, code: "VALIDATION", message: "Saved item id is required" };

    const { default: prisma } = await import("@/lib/prisma");
    const existingItem = await prisma.savedItem.findFirst({
      where: { id: itemId, userId },
      select: { id: true },
    });

    if (!existingItem) return { ok: false, code: "NOT_FOUND", message: "Saved item not found" };

    await prisma.savedItem.delete({ where: { id: existingItem.id } });

    revalidatePath("/my/saved");

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return unauthorized();

    throw error;
  }
};
