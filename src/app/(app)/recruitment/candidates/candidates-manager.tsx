"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, MoreHorizontal, Plus, Search, SearchX, Users2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  CANDIDATE_STATUS_LABELS,
  CANDIDATE_STATUS_VALUES,
  type Candidate,
  type CandidateStatus,
  type JobPosition,
} from "@/lib/types/recruitment";
import { candidateSchema, type CandidateInput } from "@/lib/validations/recruitment";
import type { VariantProps } from "class-variance-authority";

import {
  createCandidate,
  deleteCandidate,
  getResumeSignedUrl,
  updateCandidate,
  updateCandidateStatus,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<CandidateStatus, BadgeVariant> = {
  applied: "outline",
  screening: "secondary",
  interview: "warning",
  second_interview: "warning",
  offer: "warning",
  hired: "success",
  rejected: "destructive",
  withdrawn: "outline",
  on_hold: "secondary",
};

const ALL = "__all__";

export function CandidatesManager({
  candidates,
  positions,
}: {
  candidates: Candidate[];
  positions: JobPosition[];
}) {
  const [query, setQuery] = useState("");
  const [positionFilter, setPositionFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [deletingCandidate, setDeletingCandidate] = useState<Candidate | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  const positionById = new Map(positions.map((p) => [p.id, p.title]));
  const positionItems = { [ALL]: "All positions", ...Object.fromEntries(positions.map((p) => [p.id, p.title])) };
  const statusItems = { [ALL]: "All statuses", ...CANDIDATE_STATUS_LABELS };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates.filter((c) => {
      if (positionFilter !== ALL && c.job_position_id !== positionFilter) return false;
      if (statusFilter !== ALL && c.status !== statusFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    });
  }, [candidates, query, positionFilter, statusFilter]);

  function openCreate() {
    setEditingCandidate(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(candidate: Candidate) {
    setEditingCandidate(candidate);
    setFormOpen(true);
  }

  function handleStatusChange(candidate: Candidate, status: CandidateStatus) {
    startTransition(async () => {
      const result = await updateCandidateStatus(candidate.id, { status });
      if ("error" in result) toast.error(result.error);
      else toast.success("Status updated");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1 min-w-48">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select items={positionItems} value={positionFilter} onValueChange={(v) => setPositionFilter(v ?? ALL)}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(positionItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={statusItems} value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? ALL)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(statusItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate} disabled={positions.length === 0}>
          <Plus />
          New candidate
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Position</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={candidates.length === 0 ? Users2 : SearchX}
                    title={candidates.length === 0 ? "No candidates yet" : "No matches"}
                    description={
                      candidates.length === 0
                        ? "Add a candidate against a job position to start tracking them through the hiring pipeline."
                        : "Try a different search term or filter."
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((candidate) => (
                <TableRow key={candidate.id} className="cursor-pointer" onClick={() => openEdit(candidate)}>
                  <TableCell className="font-medium">
                    <div>{candidate.name}</div>
                    <div className="text-xs text-muted-foreground">{candidate.email}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {positionById.get(candidate.job_position_id) ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{candidate.source ?? "—"}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Select
                      items={CANDIDATE_STATUS_LABELS}
                      value={candidate.status}
                      onValueChange={(v) => handleStatusChange(candidate, v as CandidateStatus)}
                    >
                      <SelectTrigger className="h-8 w-40">
                        <Badge variant={STATUS_BADGE_VARIANT[candidate.status]} className="mr-1">
                          {CANDIDATE_STATUS_LABELS[candidate.status]}
                        </Badge>
                      </SelectTrigger>
                      <SelectContent>
                        {CANDIDATE_STATUS_VALUES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {CANDIDATE_STATUS_LABELS[status]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(candidate)}>View / edit</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingCandidate(candidate)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <CandidateFormDialog
        key={editingCandidate?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        candidate={editingCandidate}
        positions={positions}
      />

      <Dialog open={!!deletingCandidate} onOpenChange={(open) => !open && setDeletingCandidate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete candidate</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingCandidate?.name}</strong>? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCandidate(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingCandidate) return;
                  const result = await deleteCandidate(deletingCandidate.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Candidate deleted");
                    setDeletingCandidate(null);
                  }
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CandidateFormDialog({
  open,
  onOpenChange,
  candidate,
  positions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidate: Candidate | null;
  positions: JobPosition[];
}) {
  const [isPending, startTransition] = useTransition();
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const positionItems = Object.fromEntries(positions.map((p) => [p.id, p.title]));

  const form = useForm({
    resolver: zodResolver(candidateSchema),
    defaultValues: {
      job_position_id: candidate?.job_position_id ?? "",
      name: candidate?.name ?? "",
      email: candidate?.email ?? "",
      phone: candidate?.phone ?? "",
      skills: candidate?.skills ?? "",
      experience: candidate?.experience ?? "",
      education: candidate?.education ?? "",
      source: candidate?.source ?? "",
      interview_notes: candidate?.interview_notes ?? "",
    },
  });

  function onSubmit(values: CandidateInput) {
    startTransition(async () => {
      const formData = new FormData();
      for (const [key, value] of Object.entries(values)) {
        formData.set(key, value ?? "");
      }
      if (resumeFile) formData.set("resume", resumeFile);

      const result = candidate
        ? await updateCandidate(candidate.id, formData)
        : await createCandidate(formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(candidate ? "Candidate updated" : "Candidate added");
      onOpenChange(false);
    });
  }

  async function handleViewResume() {
    if (!candidate) return;
    setIsDownloading(true);
    const result = await getResumeSignedUrl(candidate.id);
    setIsDownloading(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{candidate ? "Edit candidate" : "New candidate"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="max-h-[70vh] space-y-4 overflow-y-auto pr-1"
          >
            <FormField
              control={form.control}
              name="job_position_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Position</FormLabel>
                  <Select
                    items={positionItems}
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!candidate}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a position" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {positions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source</FormLabel>
                    <FormControl>
                      <Input placeholder="LinkedIn, Referral..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="skills"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Skills</FormLabel>
                  <FormControl>
                    <Input placeholder="React, Node.js, SQL" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="experience"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Experience</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="education"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Education</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="interview_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Interview notes</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-1.5">
              <FormLabel>Resume</FormLabel>
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                />
                {candidate?.resume_path && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isDownloading}
                    onClick={handleViewResume}
                  >
                    <Download />
                    View
                  </Button>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : candidate ? "Save changes" : "Add candidate"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
