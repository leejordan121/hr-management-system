"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Award, GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  CERTIFICATION_STATUS_LABELS,
  getCertificationStatus,
  PROFICIENCY_LEVEL_LABELS,
  SKILL_CATEGORY_LABELS,
  type Certification,
  type CertificationStatus,
  type Skill,
} from "@/lib/types/skill";
import {
  certificationSchema,
  employeeSkillSchema,
  type CertificationInput,
  type EmployeeSkillInput,
} from "@/lib/validations/skill";
import type { VariantProps } from "class-variance-authority";

import type { EmployeeSkillRow } from "./page";
import {
  addSkill,
  deleteCertification,
  getCertificateUrl,
  removeSkill,
  saveCertification,
  updateSkill,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const CERT_STATUS_BADGE_VARIANT: Record<CertificationStatus, BadgeVariant> = {
  active: "success",
  expiring_soon: "warning",
  expired: "destructive",
};

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function SkillsCertificationsManager({
  employeeSkills,
  skills,
  certifications,
}: {
  employeeSkills: EmployeeSkillRow[];
  skills: Skill[];
  certifications: Certification[];
}) {
  return (
    <Tabs defaultValue="skills">
      <TabsList>
        <TabsTrigger value="skills">Skills</TabsTrigger>
        <TabsTrigger value="certifications">Certifications</TabsTrigger>
      </TabsList>
      <TabsContent value="skills">
        <SkillsTab employeeSkills={employeeSkills} skills={skills} />
      </TabsContent>
      <TabsContent value="certifications">
        <CertificationsTab certifications={certifications} />
      </TabsContent>
    </Tabs>
  );
}

function SkillsTab({
  employeeSkills,
  skills,
}: {
  employeeSkills: EmployeeSkillRow[];
  skills: Skill[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<EmployeeSkillRow | null>(null);
  const [isPending, startTransition] = useTransition();

  const addedSkillIds = new Set(employeeSkills.map((s) => s.skill_id));
  const availableSkills = skills.filter((s) => !addedSkillIds.has(s.id));

  function openAdd() {
    setEditingSkill(null);
    setFormOpen(true);
  }

  function openEdit(skill: EmployeeSkillRow) {
    setEditingSkill(skill);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openAdd} disabled={availableSkills.length === 0}>
          <Plus />
          Add skill
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Skill</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Proficiency</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {employeeSkills.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={GraduationCap}
                    title="No skills added yet"
                    description="Add a skill to start building your profile."
                  />
                </TableCell>
              </TableRow>
            ) : (
              employeeSkills.map((es) => (
                <TableRow key={es.id}>
                  <TableCell className="font-medium">{es.skills?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {es.skills ? SKILL_CATEGORY_LABELS[es.skills.category as keyof typeof SKILL_CATEGORY_LABELS] : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{PROFICIENCY_LEVEL_LABELS[es.proficiency_level]}</Badge>
                  </TableCell>
                  <TableCell className="max-w-64 truncate text-muted-foreground">
                    {es.notes ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(es)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const result = await removeSkill(es.id);
                            if ("error" in result) toast.error(result.error);
                            else toast.success("Skill removed");
                          })
                        }
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <SkillFormDialog
        key={editingSkill?.id ?? "new"}
        open={formOpen}
        onOpenChange={setFormOpen}
        employeeSkill={editingSkill}
        availableSkills={availableSkills}
      />
    </div>
  );
}

function SkillFormDialog({
  open,
  onOpenChange,
  employeeSkill,
  availableSkills,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeSkill: EmployeeSkillRow | null;
  availableSkills: Skill[];
}) {
  const [isPending, startTransition] = useTransition();

  const skillItems = Object.fromEntries(availableSkills.map((s) => [s.id, s.name]));

  const form = useForm({
    resolver: zodResolver(employeeSkillSchema),
    defaultValues: {
      skill_id: employeeSkill?.skill_id ?? "",
      proficiency_level: employeeSkill?.proficiency_level ?? "intermediate",
      notes: employeeSkill?.notes ?? "",
    },
  });

  function onSubmit(values: EmployeeSkillInput) {
    startTransition(async () => {
      const result = employeeSkill
        ? await updateSkill(employeeSkill.id, values)
        : await addSkill(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(employeeSkill ? "Skill updated" : "Skill added");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{employeeSkill ? "Edit skill" : "Add skill"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="skill_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Skill</FormLabel>
                  <Select
                    items={skillItems}
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!employeeSkill}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a skill" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableSkills.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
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
              name="proficiency_level"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Proficiency</FormLabel>
                  <Select
                    items={PROFICIENCY_LEVEL_LABELS}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                      <SelectItem value="expert">Expert</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : employeeSkill ? "Save changes" : "Add skill"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function CertificationsTab({ certifications }: { certifications: Certification[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<Certification | null>(null);
  const [deletingCert, setDeletingCert] = useState<Certification | null>(null);
  const [newFormNonce, setNewFormNonce] = useState(0);
  const [isPending, startTransition] = useTransition();

  function openCreate() {
    setEditingCert(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(cert: Certification) {
    setEditingCert(cert);
    setFormOpen(true);
  }

  function handleViewFile(certId: string) {
    startTransition(async () => {
      const result = await getCertificateUrl(certId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New certification
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Issuing Organization</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {certifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Award}
                    title="No certifications yet"
                    description="Add a certification or license to track its renewal date."
                  />
                </TableCell>
              </TableRow>
            ) : (
              certifications.map((cert) => {
                const status = getCertificationStatus(cert.expiry_date);
                return (
                  <TableRow key={cert.id}>
                    <TableCell className="font-medium">{cert.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {cert.issuing_organization ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(cert.expiry_date)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={CERT_STATUS_BADGE_VARIANT[status]}>
                        {CERTIFICATION_STATUS_LABELS[status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {cert.certificate_file_path && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleViewFile(cert.id)}
                          >
                            File
                          </Button>
                        )}
                        <Button variant="ghost" size="icon-sm" onClick={() => openEdit(cert)}>
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeletingCert(cert)}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <CertificationFormDialog
        key={editingCert?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        certification={editingCert}
      />

      <Dialog open={!!deletingCert} onOpenChange={(open) => !open && setDeletingCert(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete certification</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingCert?.name}</strong>? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCert(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingCert) return;
                  const result = await deleteCertification(deletingCert.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Certification deleted");
                    setDeletingCert(null);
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

function CertificationFormDialog({
  open,
  onOpenChange,
  certification,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certification: Certification | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);

  const form = useForm({
    resolver: zodResolver(certificationSchema),
    defaultValues: {
      name: certification?.name ?? "",
      issuing_organization: certification?.issuing_organization ?? "",
      credential_id: certification?.credential_id ?? "",
      issue_date: certification?.issue_date ?? "",
      expiry_date: certification?.expiry_date ?? "",
      notes: certification?.notes ?? "",
    },
  });

  function onSubmit(values: CertificationInput) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("issuing_organization", values.issuing_organization ?? "");
      formData.set("credential_id", values.credential_id ?? "");
      formData.set("issue_date", values.issue_date ?? "");
      formData.set("expiry_date", values.expiry_date ?? "");
      formData.set("notes", values.notes ?? "");
      if (file) formData.set("certificate", file);

      const result = await saveCertification(certification?.id ?? null, formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(certification ? "Certification updated" : "Certification added");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{certification ? "Edit certification" : "New certification"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="max-h-[70vh] space-y-4 overflow-y-auto pr-1"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="AWS Certified Solutions Architect" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="issuing_organization"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issuing organization</FormLabel>
                    <FormControl>
                      <Input placeholder="Amazon Web Services" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="credential_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Credential ID (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="issue_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issue date (optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expiry_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiry date (optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">Certificate file (optional)</label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {certification?.certificate_file_path && !file && (
                <p className="text-xs text-muted-foreground">A file is already attached.</p>
              )}
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : certification ? "Save changes" : "Add certification"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
