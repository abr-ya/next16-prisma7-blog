"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { useState } from "react";
import { toast } from "sonner";

import { createTrackSourceAlias } from "@/app/_data/track-source-aliases";
import { workspaceNamespace } from "@/app/i18n/settings";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/index";

// feature-166: the owner-only badge. The visible text is the alias when one
// exists and the raw source otherwise; the raw value stays in the tooltip so
// the owner can always see what the name replaces. The pencil is rendered only
// when the viewer owns the track and the badge has a source, so another viewer
// cannot discover the action.

type TrackSourceBadgeProps = {
  text: string | null;
  rawValue: string;
  kind: "APP" | "DEVICE";
  currentLabel: string;
  canRename: boolean;
};

export const TrackSourceBadge = ({ text, rawValue, kind, currentLabel, canRename }: TrackSourceBadgeProps) => {
  const router = useRouter();
  const { t } = useT(workspaceNamespace);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(currentLabel);
  const [isSaving, setIsSaving] = useState(false);

  if (!text) return null;

  const handleOpen = () => {
    setLabel(currentLabel);
    setOpen(true);
  };

  const handleSave = async () => {
    const trimmed = label.trim();

    if (!trimmed) {
      toast.error(t("sourceAliases.labelRequired"));

      return;
    }

    setIsSaving(true);
    const result = await createTrackSourceAlias({ kind, rawValue, label: trimmed });
    setIsSaving(false);

    if (!result.ok) {
      toast.error(result.message);

      return;
    }

    toast.success(t("sourceAliases.renamed"));
    setOpen(false);
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1">
      <Badge variant="outline" title={rawValue}>
        {text}
      </Badge>

      {canRename ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6"
          title={t("sourceAliases.renameSource")}
          aria-label={t("sourceAliases.renameSource")}
          onClick={handleOpen}
        >
          <Pencil className="size-3.5" />
        </Button>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("sourceAliases.renameTitle")}</DialogTitle>
            <DialogDescription>{t("sourceAliases.renameDescription")}</DialogDescription>
          </DialogHeader>

          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="track-source-alias-label" className="text-sm font-medium">
                {t("sourceAliases.label")}
              </label>
              <Input
                id="track-source-alias-label"
                value={label}
                maxLength={60}
                placeholder={t("sourceAliases.labelPlaceholder")}
                onChange={(event) => setLabel(event.target.value)}
              />
            </div>

            <p className="text-muted-foreground text-xs">
              {t("sourceAliases.rawValue")}: <span className="font-mono">{rawValue}</span>
            </p>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t("sourceAliases.cancel")}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {t("sourceAliases.save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TrackSourceBadge;
