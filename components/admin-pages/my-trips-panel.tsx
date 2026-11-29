"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createHike,
  deleteHike,
  updateHike,
  type HikeListItem,
  type PublicTripCreationCapability,
} from "@/app/_data/hikes";
import { tripsNamespace, workspaceNamespace } from "@/app/i18n/settings";
import { HikeFormDialog } from "@/components/dialogs/trips";
import { type HikeFormValues } from "@/components/forms/trips";
import { createMyTripsColumns } from "@/components/admin-pages/my-trips-columns";
import { Button, ConfirmDialog, DataTable } from "@/components/index";
import type { HikeStatus, HikeType } from "@/generated/prisma/enums";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

// feature-163: the owner-side trips panel. It is deliberately not the
// administrative panel: it mounts no track/photo/note manager and reads its
// rows from props, while the data layer keeps every operation owner-scoped.
// Creation is the only guarded action, and the guard state comes from the same
// server-derived capability the public `/trips` control uses.

type MyTripsPanelProps = {
  trips: HikeListItem[];
  capability: PublicTripCreationCapability;
};

export const MyTripsPanel = ({ trips, capability }: MyTripsPanelProps) => {
  const router = useRouter();
  const { t, i18n } = useT(workspaceNamespace);
  const { t: tTrips } = useT(tripsNamespace);
  const activeLanguage = i18n.resolvedLanguage ?? i18n.language;
  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<HikeListItem | null>(null);

  const deleteConfirm = useDeleteRowConfirm<HikeListItem>({
    deleteAction: deleteHike,
    title: t("myTrips.deleteTitle"),
    getDescription: (trip) => t("myTrips.deleteDescription", { title: trip.title }),
    deletedMsg: t("myTrips.deleted"),
    notFoundMsg: t("myTrips.notFound"),
  });

  const columns = useMemo(
    () =>
      createMyTripsColumns({
        activeLanguage,
        labels: {
          title: t("myTrips.title"),
          dates: t("myTrips.dates"),
          type: t("myTrips.type"),
          status: t("myTrips.status"),
          tracks: t("myTrips.tracks"),
          photos: t("myTrips.photos"),
          updated: t("myTrips.updatedAt"),
          edit: t("myTrips.edit"),
          open: t("myTrips.open"),
          delete: t("myTrips.delete"),
          typeLabels: {
            HIKING: t("myTrips.typeHiking"),
            MOUNTAIN: t("myTrips.typeMountain"),
            WATER: t("myTrips.typeWater"),
            SKI: t("myTrips.typeSki"),
            BIKE: t("myTrips.typeBike"),
            OTHER: t("myTrips.typeOther"),
          },
          statusLabels: {
            DRAFT: t("myTrips.statusDraft"),
            PUBLISHED: t("myTrips.statusPublished"),
          },
        },
        onEditTrip: (trip) => {
          setEditingTrip(trip);
          setFormOpen(true);
        },
        onSetDeleteTarget: deleteConfirm.setTarget,
      }),
    [activeLanguage, deleteConfirm.setTarget, t],
  );

  const handleCreateClick = () => {
    setEditingTrip(null);
    setFormOpen(true);
  };

  const handleSubmit = async (values: HikeFormValues) => {
    const payload = {
      ...values,
      type: values.type as HikeType,
      status: values.status as HikeStatus,
    };

    if (editingTrip) {
      await updateHike({ id: editingTrip.id, ...payload });
      toast.success(t("myTrips.updated"));
    } else {
      const created = await createHike(payload);

      toast.success(created.status === "PUBLISHED" ? t("myTrips.createdPublished") : t("myTrips.createdDraft"));
    }

    router.refresh();
  };

  const reason = capability.eligible ? null : capability.reason;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {reason === "insufficient-trust" ? (
          <p className="text-muted-foreground text-sm">{tTrips("addTripInsufficientTrust")}</p>
        ) : null}
        {reason === "verified-trip-quota-reached" ? (
          <p className="text-muted-foreground text-sm">{tTrips("addTripQuotaReached")}</p>
        ) : null}
        <Button type="button" disabled={!capability.eligible} onClick={handleCreateClick}>
          <Plus />
          {t("myTrips.add")}
        </Button>
      </div>

      {trips.length === 0 ? (
        <div className="rounded-md border p-8 text-center text-sm text-muted-foreground">{t("myTrips.empty")}</div>
      ) : (
        <DataTable data={trips} columns={columns} pagination={{ pageSize: 10 }} />
      )}

      <HikeFormDialog
        hike={editingTrip}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingTrip(null);
        }}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </div>
  );
};

export default MyTripsPanel;
