"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Edit, ImageIcon, Trash2 } from "lucide-react";

import type { SavedItemListItem } from "@/app/_data/saved-items";
import { Button } from "@/components/index";
import { getYouTubeThumbnailUrl } from "@/lib/video-providers/youtube";

// feature-162: the saved items table. The title is the link itself — opening a
// capture is the first thing an owner does with it — and the URL is repeated as
// a muted line so a capture whose title says nothing still reads. Editing and
// deleting are the only row actions; the stored type is not shown in this slice.

type SavedItemColumnLabels = {
  title: string;
  note: string;
  added: string;
  edit: string;
  delete: string;
};

type CreateSavedItemColumnsInput = {
  activeLanguage: string;
  labels: SavedItemColumnLabels;
  onEditItem: (item: SavedItemListItem) => void;
  onSetDeleteTarget: (item: SavedItemListItem) => void;
};

const createSavedItemColumns = ({
  activeLanguage,
  labels,
  onEditItem,
  onSetDeleteTarget,
}: CreateSavedItemColumnsInput): ColumnDef<SavedItemListItem>[] => [
  {
    accessorKey: "title",
    header: labels.title,
    cell: ({ row }) => {
      // feature-164: the owner image wins; a video item without one falls back
      // to the thumbnail derived from its provider id; anything else gets a
      // placeholder, never a third-party request.
      const thumbnailUrl = row.original.imageFileAsset?.id
        ? `/files/${row.original.imageFileAsset.id}/thumbnail`
        : row.original.type === "VIDEO"
          ? getYouTubeThumbnailUrl(row.original.url)
          : null;

      return (
        <div className="flex max-w-[28rem] items-start gap-3">
          <div className="bg-muted relative h-10 w-16 shrink-0 overflow-hidden rounded border">
            {thumbnailUrl ? (
              <img src={thumbnailUrl} alt="" className="size-full object-cover" />
            ) : (
              <span className="text-muted-foreground flex h-full w-full items-center justify-center">
                <ImageIcon className="size-4" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <a
              href={row.original.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline-offset-4 hover:underline"
              title={row.original.url}
            >
              <span className="line-clamp-1">{row.original.title}</span>
            </a>
            <span className="text-muted-foreground truncate font-mono text-xs" title={row.original.url}>
              {row.original.url}
            </span>
          </div>
        </div>
      );
    },
  },
  {
    id: "note",
    header: labels.note,
    cell: ({ row }) =>
      row.original.note ? (
        <span className="line-clamp-2 max-w-[24rem] text-sm">{row.original.note}</span>
      ) : (
        <span className="text-muted-foreground text-sm">—</span>
      ),
  },
  {
    id: "createdAt",
    header: labels.added,
    cell: ({ row }) => (
      <span className="text-sm">
        {new Intl.DateTimeFormat(activeLanguage, {
          year: "numeric",
          month: "short",
          day: "numeric",
        }).format(new Date(row.original.createdAt))}
      </span>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={labels.edit}
          aria-label={labels.edit}
          onClick={() => onEditItem(row.original)}
        >
          <Edit className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={labels.delete}
          aria-label={labels.delete}
          onClick={() => onSetDeleteTarget(row.original)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    ),
  },
];

export { createSavedItemColumns };
export type { CreateSavedItemColumnsInput, SavedItemColumnLabels };
