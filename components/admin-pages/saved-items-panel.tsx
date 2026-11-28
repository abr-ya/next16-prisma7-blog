"use client";

import { Plus } from "lucide-react";
import { useT } from "next-i18next/client";
import { useMemo, useState } from "react";

import { deleteSavedItem, type SavedItemListItem } from "@/app/_data/saved-items";
import { workspaceNamespace } from "@/app/i18n/settings";
import { createSavedItemColumns } from "@/components/admin-pages/saved-item-columns";
import { SavedItemFormDialog } from "@/components/admin-pages/saved-item-form-dialog";
import { Button, ConfirmDialog, DataTable } from "@/components/index";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

// feature-162: the owner-side capture list. It owns the capture/edit dialog and
// the delete confirmation and reads the list from its props — the owner
// scoping happens in the data layer, never in this component.

type SavedItemsPanelProps = {
  items: SavedItemListItem[];
};

export const SavedItemsPanel = ({ items }: SavedItemsPanelProps) => {
  const { t, i18n } = useT(workspaceNamespace);
  const activeLanguage = i18n.resolvedLanguage ?? i18n.language;
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SavedItemListItem | null>(null);

  const deleteConfirm = useDeleteRowConfirm<SavedItemListItem>({
    // The shared hook reports a boolean, while the action answers with a typed
    // result. A missing item or one owned by somebody else comes back as
    // NOT_FOUND, which is exactly what `notFoundMsg` says.
    deleteAction: async (id) => {
      const result = await deleteSavedItem(id);

      return { success: result.ok };
    },
    title: t("saved.deleteTitle"),
    getDescription: (row) => t("saved.deleteDescription", { title: row.title }),
    deletedMsg: t("saved.deleted"),
    notFoundMsg: t("saved.notFound"),
  });

  const columns = useMemo(
    () =>
      createSavedItemColumns({
        activeLanguage,
        labels: {
          title: t("saved.title"),
          note: t("saved.note"),
          added: t("saved.added"),
          edit: t("saved.edit"),
          delete: t("saved.delete"),
        },
        onEditItem: (item) => {
          setEditingItem(item);
          setFormOpen(true);
        },
        onSetDeleteTarget: deleteConfirm.setTarget,
      }),
    [activeLanguage, deleteConfirm.setTarget, t],
  );

  const handleCreateClick = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex justify-end">
        <Button type="button" onClick={handleCreateClick}>
          <Plus />
          {t("saved.add")}
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border p-8 text-center text-sm text-muted-foreground">{t("saved.empty")}</div>
      ) : (
        <DataTable data={items} columns={columns} pagination={{ pageSize: 10 }} />
      )}

      <SavedItemFormDialog
        item={editingItem}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingItem(null);
        }}
      />

      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </div>
  );
};

export default SavedItemsPanel;
