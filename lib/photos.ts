import type { PhotoStatus } from "@/generated/prisma/enums";

export type PhotoInputValues = {
  title: string;
  description?: string | null;
  status?: PhotoStatus;
  fileAssetId?: string | null;
};

export type NormalizedPhotoInput = {
  title: string;
  description: string | null;
  status: PhotoStatus;
  fileAssetId: string;
};

export const photoStatusOptions = [
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Published" },
] as const satisfies { value: PhotoStatus; label: string }[];

const PHOTO_STATUSES = new Set<PhotoStatus>(["DRAFT", "PUBLISHED"]);

const normalizeRequiredText = (value: string, fieldName: string) => {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }

  return normalized;
};

const normalizeOptionalText = (value?: string | null) => {
  const normalized = value?.trim();

  return normalized ? normalized : null;
};

const normalizeFileAssetId = (fileAssetId?: string | null) => {
  const normalizedId = (fileAssetId ?? "").trim();

  if (!normalizedId) {
    throw new Error("At least one photo image is required");
  }

  return normalizedId;
};

export const normalizePhotoInput = ({
  title,
  description,
  status = "DRAFT",
  fileAssetId,
}: PhotoInputValues): NormalizedPhotoInput => {
  if (!PHOTO_STATUSES.has(status)) {
    throw new Error("Photo status is invalid");
  }

  return {
    title: normalizeRequiredText(title, "Title"),
    description: normalizeOptionalText(description),
    status,
    fileAssetId: normalizeFileAssetId(fileAssetId),
  };
};

export const formatPhotoStatus = (status: PhotoStatus) =>
  photoStatusOptions.find((option) => option.value === status)?.label ?? status;
