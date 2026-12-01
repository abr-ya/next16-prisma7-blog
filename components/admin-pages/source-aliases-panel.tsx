"use client";

import { Edit, Plus, Trash2 } from "lucide-react";
import { useT } from "next-i18next/client";
import { useState } from "react";

import { deleteTrackSourceAlias, type TrackSourceAliasListItem } from "@/app/_data/track-source-aliases";
import { workspaceNamespace } from "@/app/i18n/settings";
import { SourceAliasFormDialog } from "@/components/admin-pages/source-alias-form-dialog";
import { Button, ConfirmDialog } from "@/components/index";
import { useDeleteRowConfirm } from "@/lib/use-delete-row-confirm";

// feature-166: the owner-side source names. The panel owns the create/edit
// dialog and the delete confirmation and reads the aliases from its props — the
// owner scoping happens in the data layer, never in this component.

type SourceAliasesPanelProps = {
  aliases: TrackSourceAliasListItem[];
};

export const SourceAliasesPanel = ({ aliases }: SourceAliasesPanelProps) => {
  const { t } = useT(workspaceNamespace);
  const [formOpen, setFormOpen] = useState(false);
  const [editingAlias, setEditingAlias] = useState<TrackSourceAliasListItem | null>(null);

  const deleteConfirm = useDeleteRowConfirm<TrackSourceAliasListItem>({
    // A row that is missing or owned by somebody else comes back as NOT_FOUND,
    // which is exactly what `notFoundMsg` says.
    deleteAction: async (id) => {
      const result = await deleteTrackSourceAlias(id);

      return { success: result.ok };
    },
    title: t("sourceAliases.deleteTitle"),
    getDescription: (row) => t("sourceAliases.deleteDescription", { label: row.label }),
    deletedMsg: t("sourceAliases.deleted"),
    notFoundMsg: t("sourceAliases.notFound"),
  });

  const groups = [
    { kind: "APP" as const, title: t("sourceAliases.apps") },
    { kind: "DEVICE" as const, title: t("sourceAliases.devices") },
  ];

  return (
    <div className="grid max-w-3xl gap-6 pb-10">
      <p className="text-muted-foreground">{t("sourceAliases.intro")}</p>

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => {
            setEditingAlias(null);
            setFormOpen(true);
          }}
        >
          <Plus />
          {t("sourceAliases.add")}
        </Button>
      </div>

      {aliases.length === 0 ? (
        <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t("sourceAliases.empty")}
        </div>
      ) : (
        groups.map((group) => {
          const rows = aliases.filter((alias) => alias.kind === group.kind);

          if (rows.length === 0) return null;

          return (
            <section key={group.kind} className="grid gap-3">
              <h2 className="text-base font-semibold">{group.title}</h2>
              <div className="grid gap-2">
                {rows.map((alias) => (
                  <div key={alias.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm">
                    <span className="font-medium">{alias.label}</span>
                    <span className="text-muted-foreground" aria-hidden="true">
                      ←
                    </span>
                    <span className="text-muted-foreground truncate font-mono text-xs">{alias.rawValue}</span>
                    <div className="ml-auto flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={t("sourceAliases.edit")}
                        aria-label={t("sourceAliases.edit")}
                        onClick={() => {
                          setEditingAlias(alias);
                          setFormOpen(true);
                        }}
                      >
                        <Edit className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={t("sourceAliases.delete")}
                        aria-label={t("sourceAliases.delete")}
                        onClick={() => deleteConfirm.setTarget(alias)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })
      )}

      <SourceAliasFormDialog
        alias={editingAlias}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingAlias(null);
        }}
      />

      <ConfirmDialog {...deleteConfirm.confirmDialogProps} />
    </div>
  );
};

export default SourceAliasesPanel;
