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
import { Textarea } from "@/components/ui/textarea";
import type { EmployeeTrainingStatus, TrainingCourse } from "@/lib/types/training";
import { trainingCourseSchema, type TrainingCourseInput } from "@/lib/validations/training";
import type { VariantProps } from "class-variance-authority";

import type { SelectableEmployee, TrainingRecordRow } from "./page";
import {
  archiveOrDeleteCourse,
  createTrainingCourse,
  enrollEmployeeInCourse,
  getTrainingCertificateUrlAdmin,
  setCourseActive,
  updateTrainingCourse,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const RECORD_STATUS_BADGE_VARIANT: Record<EmployeeTrainingStatus, BadgeVariant> = {
  enrolled: "warning",
  completed: "success",
  dropped: "outline",
};

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCost(n: number | null): string {
  return n != null ? `$${n.toFixed(2)}` : "—";
}

export function CompanyTrainingManager({
  courses,
  records,
  employees,
}: {
  courses: TrainingCourse[];
  records: TrainingRecordRow[];
  employees: SelectableEmployee[];
}) {
  const t = useTranslations("modules.company.training");
  return (
    <Tabs defaultValue="courses">
      <TabsList>
        <TabsTrigger value="courses">{t("courses")}</TabsTrigger>
        <TabsTrigger value="records">{t("trainingRecords")}</TabsTrigger>
      </TabsList>
      <TabsContent value="courses">
        <CoursesTab courses={courses} />
      </TabsContent>
      <TabsContent value="records">
        <TrainingRecordsTab records={records} courses={courses} employees={employees} />
      </TabsContent>
    </Tabs>
  );
}

function CoursesTab({ courses }: { courses: TrainingCourse[] }) {
  const t = useTranslations("modules.company.training");
  const tc = useTranslations("common");
  const tActivate = useTranslations("modules.company.skillsCertifications");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<TrainingCourse | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<TrainingCourse | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingCourse(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(course: TrainingCourse) {
    setEditingCourse(course);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newCourse")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("name")}</TableHead>
              <TableHead>{t("instructor")}</TableHead>
              <TableHead>{t("provider")}</TableHead>
              <TableHead>{t("cost")}</TableHead>
              <TableHead>{t("dates")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={GraduationCap}
                    title={t("noCoursesTitle")}
                    description={t("noCoursesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              courses.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="font-medium">{course.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {course.instructor ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {course.provider ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatCost(course.cost)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(course.start_date)} – {formatDate(course.end_date)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={course.is_active ? "success" : "outline"}>
                      {course.is_active ? tc("active") : tc("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(course)}>{tc("edit")}</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await setCourseActive(course.id, !course.is_active);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(course.is_active ? t("courseDeactivated") : t("courseActivated"));
                            })
                          }
                        >
                          {course.is_active ? tActivate("deactivate") : tActivate("activate")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingCourse(course)}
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

      <CourseFormDialog
        key={editingCourse?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        course={editingCourse}
      />

      <Dialog open={!!deletingCourse} onOpenChange={(open) => !open && setDeletingCourse(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteCourse")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm", { name: deletingCourse?.name ?? "" })}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCourse(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingCourse) return;
                  const result = await archiveOrDeleteCourse(deletingCourse.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("courseRemoved"));
                    setDeletingCourse(null);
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

function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: TrainingCourse | null;
}) {
  const t = useTranslations("modules.company.training");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(trainingCourseSchema),
    defaultValues: {
      name: course?.name ?? "",
      instructor: course?.instructor ?? "",
      provider: course?.provider ?? "",
      duration: course?.duration ?? "",
      cost: course?.cost ?? "",
      start_date: course?.start_date ?? "",
      end_date: course?.end_date ?? "",
      description: course?.description ?? "",
    },
  });

  function onSubmit(values: TrainingCourseInput) {
    startTransition(async () => {
      const result = course
        ? await updateTrainingCourse(course.id, values)
        : await createTrainingCourse(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(course ? t("courseUpdated") : t("courseCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{course ? t("editCourse") : t("newCourse")}</DialogTitle>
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
                  <FormLabel>{t("courseName")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="instructor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("instructor")}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="provider"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("provider")}</FormLabel>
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
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("duration")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("durationPlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("cost")}</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("startDateOptional")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("endDateOptional")}</FormLabel>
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("descriptionOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : course ? tc("saveChanges") : t("createCourse")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function TrainingRecordsTab({
  records,
  courses,
  employees,
}: {
  records: TrainingRecordRow[];
  courses: TrainingCourse[];
  employees: SelectableEmployee[];
}) {
  const t = useTranslations("modules.company.training");
  const tc = useTranslations("common");
  const tRecordStatus = useTranslations("statusLabels.employeeTraining");
  const [courseId, setCourseId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [isPending, startTransition] = useTransition();

  const activeCourses = courses.filter((c) => c.is_active);

  function handleEnroll() {
    if (!courseId || !employeeId) return;
    startTransition(async () => {
      const result = await enrollEmployeeInCourse(courseId, employeeId);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success(t("employeeEnrolled"));
        setCourseId("");
        setEmployeeId("");
      }
    });
  }

  function handleViewCertificate(trainingId: string) {
    startTransition(async () => {
      const result = await getTrainingCertificateUrlAdmin(trainingId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap gap-2">
        <Select
          items={Object.fromEntries(activeCourses.map((c) => [c.id, c.name]))}
          value={courseId}
          onValueChange={(v) => setCourseId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={t("choosePlan")} />
          </SelectTrigger>
          <SelectContent>
            {activeCourses.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]))}
          value={employeeId}
          onValueChange={(v) => setEmployeeId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={t("chooseEmployee")} />
          </SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.full_name ?? e.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleEnroll} disabled={!courseId || !employeeId || isPending}>
          {t("enroll")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("course")}</TableHead>
              <TableHead>{t("completionDate")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Award}
                    title={t("noRecordsTitle")}
                    description={t("noRecordsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              records.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    {r.employee?.full_name ?? r.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell>{r.training_courses?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(r.completion_date)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={RECORD_STATUS_BADGE_VARIANT[r.status]}>
                      {tRecordStatus(r.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {r.certificate_file_path && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleViewCertificate(r.id)}
                      >
                        {t("certificate")}
                      </Button>
                    )}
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
