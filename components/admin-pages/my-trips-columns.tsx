"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Edit, ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";

import type { HikeListItem } from "@/app/_data/hikes";
import { Badge, Button, SortableHeader } from "@/components/index";
import type { HikeStatus, HikeType } from "@/generated/prisma/enums";

// feature-163: the owner trips table. The title links to the public page only
// when the trip is published — a draft has no public address — and the two
// counts read the associations `getAllHikes` already loads. Type and status
// labels arrive pre-localized so the table follows the interface language
// without changing the shared English formatters the admin surface uses.

type MyTripsColumnLabels = {
  title: string;
  dates: string;
  type: string;
  status: string;
  tracks: string;
  photos: string;
  updated: string;
  edit: string;
  open: string;
  delete: string;
  typeLabels: Record<HikeType, string>;
  statusLabels: Record<HikeStatus, string>;
};

type CreateMyTripsColumnsInput = {
  activeLanguage: string;
  labels: MyTripsColumnLabels;
  onEditTrip: (trip: HikeListItem) => void;
  onSetDeleteTarget: (trip: HikeListItem) => void;
};

const formatDate = (value: Date | string, language: string) =>
  new Intl.DateTimeFormat(language, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));

const formatDateRange = (trip: HikeListItem, language: string) =>
  `${formatDate(trip.startDate, language)} – ${formatDate(trip.endDate, language)}`;

const createMyTripsColumns = ({
  activeLanguage,
  labels,
  onEditTrip,
  onSetDeleteTarget,
}: CreateMyTripsColumnsInput): ColumnDef<HikeListItem>[] => [
  {
    accessorKey: "title",
    header: ({ column }) => <SortableHeader column={column} label={labels.title} />,
    cell: ({ row }) =>
      row.original.status === "PUBLISHED" ? (
        <Link
          href={`/trips/${row.original.slug}`}
          className="font-medium underline-offset-4 hover:underline"
          title={labels.open}
        >
          {row.original.title}
        </Link>
      ) : (
        <div className="font-medium">{row.original.title}</div>
      ),
  },
  {
    accessorKey: "startDate",
    header: ({ column }) => <SortableHeader column={column} label={labels.dates} />,
    cell: ({ row }) => <span className="text-sm">{formatDateRange(row.original, activeLanguage)}</span>,
  },
  {
    accessorKey: "type",
    header: labels.type,
    cell: ({ row }) => <Badge variant="outline">{labels.typeLabels[row.original.type]}</Badge>,
  },
  {
    accessorKey: "status",
    header: labels.status,
    cell: ({ row }) => (
      <Badge variant={row.original.status === "PUBLISHED" ? "default" : "secondary"}>
        {labels.statusLabels[row.original.status]}
      </Badge>
    ),
  },
  {
    id: "tracks",
    header: labels.tracks,
    cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.tracks.length}</span>,
  },
  {
    id: "photos",
    header: labels.photos,
    cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.photos.length}</span>,
  },
  {
    accessorKey: "updatedAt",
    header: labels.updated,
    cell: ({ row }) => <span className="text-sm">{formatDate(row.original.updatedAt, activeLanguage)}</span>,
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
          onClick={() => onEditTrip(row.original)}
        >
          <Edit className="size-4" />
        </Button>
        {row.original.status === "PUBLISHED" ? (
          <Button type="button" variant="ghost" size="icon" title={labels.open} aria-label={labels.open} asChild>
            <Link href={`/trips/${row.original.slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" />
            </Link>
          </Button>
        ) : null}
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

export { createMyTripsColumns };
export type { CreateMyTripsColumnsInput, MyTripsColumnLabels };
