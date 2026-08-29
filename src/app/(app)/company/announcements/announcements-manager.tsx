"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Megaphone, MoreHorizontal, Pin, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Announcement } from "@/lib/types/announcement";
import type { Branch, Department } from "@/lib/types/company";
import {
  announcementSchema,
  type AnnouncementInput,
} from "@/lib/validations/announcement";

import { createAnnouncement, deleteAnnouncement, updateAnnouncement } from "./actions";

const NONE = "__none__";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AnnouncementsManager({
  announcements,
  branches,
  departments,
  canManage,
}: {
  announcements: Announcement[];
  branches: Branch[];
  departments: Department[];
  canManage: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [deletingAnnouncement, setDeletingAnnouncement] = useState<Announcement | null>(null);
  const [isPending, startTransition] = useTransition();
  // Bumped on every "new" open so the form dialog fully remounts (and
  // react-hook-form resets) instead of reusing the same "new" key from a
  // previous creation in this session -- otherwise leftover field values
  // (e.g. a checked checkbox) silently carry into the next new entry.
  const [newFormNonce, setNewFormNonce] = useState(0);
  const t = useTranslations("modules.announcements");
  const tc = useTranslations("common");

  const branchesById = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const departmentsById = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  );

  function scopeLabel(announcement: Announcement) {
    if (announcement.branch_id) return branchesById.get(announcement.branch_id)?.name ?? t("branchScope");
    if (announcement.department_id)
      return departmentsById.get(announcement.department_id)?.name ?? t("departmentScope");
    return t("companyWide");
  }

  function openCreate() {
    setEditingAnnouncement(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(announcement: Announcement) {
    setEditingAnnouncement(announcement);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus />
            {t("newAnnouncement")}
          </Button>
        </div>
      )}

      {announcements.length === 0 ? (
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <EmptyState
            icon={Megaphone}
            title={t("noAnnouncements")}
            description={
              canManage
                ? t("noAnnouncementsAdmin")
                : t("noAnnouncementsEmployee")
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <div key={announcement.id} className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {announcement.is_pinned && (
                    <Badge variant="warning">
                      <Pin className="size-3" />
                      {t("pinned")}
                    </Badge>
                  )}
                  <h3 className="font-medium">{announcement.title}</h3>
                </div>
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(announcement)}>
                        {tc("edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeletingAnnouncement(announcement)}
                      >
                        {tc("delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                {announcement.body}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span>{scopeLabel(announcement)}</span>
                <span>·</span>
                <span>{formatDate(announcement.created_at)}</span>
                {announcement.expires_at && (
                  <>
                    <span>·</span>
                    <span>{t("expires", { date: formatDate(announcement.expires_at) })}</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AnnouncementFormDialog
        key={editingAnnouncement?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        announcement={editingAnnouncement}
        branches={branches}
        departments={departments}
      />

      <Dialog
        open={!!deletingAnnouncement}
        onOpenChange={(open) => !open && setDeletingAnnouncement(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteAnnouncementTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteAnnouncementConfirm", { title: deletingAnnouncement?.title ?? "" })}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingAnnouncement(null)}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingAnnouncement) return;
                  const result = await deleteAnnouncement(deletingAnnouncement.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("announcementDeleted"));
                    setDeletingAnnouncement(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AnnouncementFormDialog({
  open,
  onOpenChange,
  announcement,
  branches,
  departments,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  announcement: Announcement | null;
  branches: Branch[];
  departments: Department[];
}) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.announcements");
  const tc = useTranslations("common");

  const form = useForm({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: announcement?.title ?? "",
      body: announcement?.body ?? "",
      is_pinned: announcement?.is_pinned ?? false,
      branch_id: announcement?.branch_id ?? "",
      department_id: announcement?.department_id ?? "",
      expires_at: announcement?.expires_at ?? "",
    },
  });

  const branchItems = useMemo(
    () => ({ [NONE]: t("none"), ...Object.fromEntries(branches.map((b) => [b.id, b.name])) }),
    [branches, t],
  );
  const departmentItems = useMemo(
    () => ({ [NONE]: t("none"), ...Object.fromEntries(departments.map((d) => [d.id, d.name])) }),
    [departments, t],
  );

  function onSubmit(values: AnnouncementInput) {
    startTransition(async () => {
      const result = announcement
        ? await updateAnnouncement(announcement.id, values)
        : await createAnnouncement(values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(announcement ? t("announcementUpdated") : t("announcementPosted"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{announcement ? t("editAnnouncement") : t("newAnnouncement")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("title")}</FormLabel>
                  <FormControl>
                    <Input placeholder="Office closed for the holiday" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("body")}</FormLabel>
                  <FormControl>
                    <Textarea rows={5} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("branchOptional")}</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("departmentOptional")}</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("leaveEmptyHint")}
            </p>
            <FormField
              control={form.control}
              name="expires_at"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("expiresOnOptional")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="is_pinned"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="font-normal">{t("pinToTop")}</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : announcement ? tc("saveChanges") : t("postAnnouncement")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
