"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Award, GraduationCap, MoreHorizontal, Plus } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CERTIFICATION_STATUS_LABELS,
  getCertificationStatus,
  PROFICIENCY_LEVEL_LABELS,
  SKILL_CATEGORY_LABELS,
  type CertificationStatus,
  type Skill,
  type SkillCategory,
} from "@/lib/types/skill";
import { skillSchema, type SkillInput } from "@/lib/validations/skill";
import type { VariantProps } from "class-variance-authority";

import type { CertificationRow, EmployeeSkillDirectoryRow } from "./page";
import {
  archiveOrDeleteSkill,
  createSkill,
  getCertificateUrlAdmin,
  setSkillActive,
  updateSkillCatalog,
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

export function CompanySkillsCertificationsManager({
  skills,
  certifications,
  employeeSkills,
}: {
  skills: Skill[];
  certifications: CertificationRow[];
  employeeSkills: EmployeeSkillDirectoryRow[];
}) {
  return (
    <Tabs defaultValue="skills">
      <TabsList>
        <TabsTrigger value="skills">Skills Catalog</TabsTrigger>
        <TabsTrigger value="employee-skills">Employee Skills</TabsTrigger>
        <TabsTrigger value="certifications">Certifications</TabsTrigger>
      </TabsList>
      <TabsContent value="skills">
        <SkillsCatalogTab skills={skills} />
      </TabsContent>
      <TabsContent value="employee-skills">
        <EmployeeSkillsDirectoryTab employeeSkills={employeeSkills} />
      </TabsContent>
      <TabsContent value="certifications">
        <CertificationsComplianceTab certifications={certifications} />
      </TabsContent>
    </Tabs>
  );
}

function SkillsCatalogTab({ skills }: { skills: Skill[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [deletingSkill, setDeletingSkill] = useState<Skill | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingSkill(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(skill: Skill) {
    setEditingSkill(skill);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New skill
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {skills.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={GraduationCap}
                    title="No skills in the catalog yet"
                    description="Add a skill so employees can tag themselves with it."
                  />
                </TableCell>
              </TableRow>
            ) : (
              skills.map((skill) => (
                <TableRow key={skill.id}>
                  <TableCell className="font-medium">{skill.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {SKILL_CATEGORY_LABELS[skill.category]}
                  </TableCell>
                  <TableCell>
                    <Badge variant={skill.is_active ? "success" : "outline"}>
                      {skill.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(skill)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await setSkillActive(skill.id, !skill.is_active);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(skill.is_active ? "Skill deactivated" : "Skill activated");
                            })
                          }
                        >
                          {skill.is_active ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingSkill(skill)}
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

      <SkillFormDialog
        key={editingSkill?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        skill={editingSkill}
      />

      <Dialog open={!!deletingSkill} onOpenChange={(open) => !open && setDeletingSkill(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete skill</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingSkill?.name}</strong>? If any employee has added it to their
            profile, it will be deactivated instead so their record is preserved.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSkill(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingSkill) return;
                  const result = await archiveOrDeleteSkill(deletingSkill.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Skill removed");
                    setDeletingSkill(null);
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

function SkillFormDialog({
  open,
  onOpenChange,
  skill,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skill: Skill | null;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(skillSchema),
    defaultValues: {
      name: skill?.name ?? "",
      category: skill?.category ?? ("technical" as SkillCategory),
    },
  });

  function onSubmit(values: SkillInput) {
    startTransition(async () => {
      const result = skill ? await updateSkillCatalog(skill.id, values) : await createSkill(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(skill ? "Skill updated" : "Skill created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{skill ? "Edit skill" : "New skill"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="React" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select items={SKILL_CATEGORY_LABELS} value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="technical">Technical</SelectItem>
                      <SelectItem value="soft">Soft Skill</SelectItem>
                      <SelectItem value="language">Language</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : skill ? "Save changes" : "Create skill"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Read-only company-wide roster -- lets HR answer "who has React at
// Advanced?" for promotions/recruitment/project-staffing decisions
// (the exact use cases the module spec calls out), filtered client-side
// since the expected row count is well within what a single fetch handles.
function EmployeeSkillsDirectoryTab({ employeeSkills }: { employeeSkills: EmployeeSkillDirectoryRow[] }) {
  const [search, setSearch] = useState("");

  const filtered = employeeSkills.filter((es) => {
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return (
      es.skills?.name.toLowerCase().includes(needle) ||
      (es.employee?.full_name ?? es.employee?.email ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4 pt-4">
      <Input
        placeholder="Search by skill or employee name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Skill</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Proficiency</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={GraduationCap}
                    title={employeeSkills.length === 0 ? "No employee skills yet" : "No matches"}
                    description={
                      employeeSkills.length === 0
                        ? "Skills employees add at Skills & Certifications will show up here."
                        : "Try a different search."
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((es) => (
                <TableRow key={es.id}>
                  <TableCell className="font-medium">
                    {es.employee?.full_name ?? es.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell>{es.skills?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {es.skills ? SKILL_CATEGORY_LABELS[es.skills.category as SkillCategory] : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{PROFICIENCY_LEVEL_LABELS[es.proficiency_level]}</Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CertificationsComplianceTab({ certifications }: { certifications: CertificationRow[] }) {
  const [isPending, startTransition] = useTransition();

  function handleViewFile(certId: string) {
    startTransition(async () => {
      const result = await getCertificateUrlAdmin(certId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Certification</TableHead>
              <TableHead>Issuing Organization</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {certifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Award}
                    title="No certifications on record"
                    description="Certifications employees add will show up here, soonest-expiring first."
                  />
                </TableCell>
              </TableRow>
            ) : (
              certifications.map((cert) => {
                const status = getCertificationStatus(cert.expiry_date);
                return (
                  <TableRow key={cert.id}>
                    <TableCell className="font-medium">
                      {cert.employee?.full_name ?? cert.employee?.email ?? "—"}
                    </TableCell>
                    <TableCell>{cert.name}</TableCell>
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
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
