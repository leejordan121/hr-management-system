"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Award, GraduationCap, MoreHorizontal, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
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
  getCertificationStatus,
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
  const t = useTranslations("modules.company.skillsCertifications");
  return (
    <Tabs defaultValue="skills">
      <TabsList>
        <TabsTrigger value="skills">{t("skillsCatalog")}</TabsTrigger>
        <TabsTrigger value="employee-skills">{t("employeeSkills")}</TabsTrigger>
        <TabsTrigger value="certifications">{t("certifications")}</TabsTrigger>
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
  const t = useTranslations("modules.company.skillsCertifications");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.skillCategory");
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
          {t("newSkill")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {skills.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={GraduationCap}
                    title={t("noSkillsTitle")}
                    description={t("noSkillsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              skills.map((skill) => (
                <TableRow key={skill.id}>
                  <TableCell className="font-medium">{skill.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {tCategory(skill.category)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={skill.is_active ? "success" : "outline"}>
                      {skill.is_active ? tc("active") : tc("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(skill)}>{tc("edit")}</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await setSkillActive(skill.id, !skill.is_active);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(skill.is_active ? t("skillDeactivated") : t("skillActivated"));
                            })
                          }
                        >
                          {skill.is_active ? t("deactivate") : t("activate")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingSkill(skill)}
                        >
                          {tc("delete")}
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
            <DialogTitle>{t("deleteSkill")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingSkill?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSkill(null)} disabled={isPending}>
              {tc("cancel")}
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
                    toast.success(t("skillRemoved"));
                    setDeletingSkill(null);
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

function SkillFormDialog({
  open,
  onOpenChange,
  skill,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skill: Skill | null;
}) {
  const t = useTranslations("modules.company.skillsCertifications");
  const tc = useTranslations("common");
  const tCategory = useTranslations("statusLabels.skillCategory");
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
      toast.success(skill ? t("skillUpdated") : t("skillCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{skill ? t("editSkill") : t("newSkill")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("name")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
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
                  <FormLabel>{tc("category")}</FormLabel>
                  <Select
                    items={{
                      technical: tCategory("technical"),
                      soft: tCategory("soft"),
                      language: tCategory("language"),
                      other: tCategory("other"),
                    }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="technical">{tCategory("technical")}</SelectItem>
                      <SelectItem value="soft">{tCategory("soft")}</SelectItem>
                      <SelectItem value="language">{tCategory("language")}</SelectItem>
                      <SelectItem value="other">{tCategory("other")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : skill ? tc("saveChanges") : t("createSkill")}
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
  const t = useTranslations("modules.company.skillsCertifications");
  const tc = useTranslations("common");
  const tSkillCol = useTranslations("modules.employeeDirectory.skills");
  const tCategory = useTranslations("statusLabels.skillCategory");
  const tProficiency = useTranslations("statusLabels.proficiencyLevel");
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
        placeholder={t("searchPlaceholder")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{tSkillCol("skill")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tSkillCol("proficiency")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    icon={GraduationCap}
                    title={employeeSkills.length === 0 ? t("noEmployeeSkillsTitle") : t("noMatchesTitle")}
                    description={
                      employeeSkills.length === 0
                        ? t("noEmployeeSkillsDescription")
                        : t("noMatchesDescription")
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
                    {es.skills ? tCategory(es.skills.category as SkillCategory) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{tProficiency(es.proficiency_level)}</Badge>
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
  const t = useTranslations("modules.company.skillsCertifications");
  const tc = useTranslations("common");
  const tCertStatus = useTranslations("statusLabels.certificationStatus");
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
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("certification")}</TableHead>
              <TableHead>{t("issuingOrganization")}</TableHead>
              <TableHead>{t("expiry")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {certifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Award}
                    title={t("noCertificationsTitle")}
                    description={t("noCertificationsDescription")}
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
                        {tCertStatus(status)}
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
                          {t("file")}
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
