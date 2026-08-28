"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { GraduationCap } from "lucide-react";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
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
  type EmployeeTraining,
  type EmployeeTrainingStatus,
  type TrainingCourse,
} from "@/lib/types/training";
import { completeTrainingSchema, type CompleteTrainingInput } from "@/lib/validations/training";
import type { VariantProps } from "class-variance-authority";

import {
  dropTraining,
  enrollInCourse,
  getTrainingCertificateUrl,
  markTrainingComplete,
  resumeTraining,
  withdrawEnrollment,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeTrainingStatus, BadgeVariant> = {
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

export function MyTrainingManager({
  courses,
  enrollments,
}: {
  courses: TrainingCourse[];
  enrollments: EmployeeTraining[];
}) {
  const [completeDialog, setCompleteDialog] = useState<{
    course: TrainingCourse;
    enrollment: EmployeeTraining;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.training");
  const tc = useTranslations("common");
  const ts = useTranslations("statusLabels.employeeTraining");

  const enrollmentByCourse = new Map(enrollments.map((e) => [e.course_id, e]));

  function handleEnroll(courseId: string) {
    startTransition(async () => {
      const result = await enrollInCourse(courseId);
      if ("error" in result) toast.error(result.error);
      else toast.success(ts("enrolled"));
    });
  }

  function handleDrop(trainingId: string) {
    startTransition(async () => {
      const result = await dropTraining(trainingId);
      if ("error" in result) toast.error(result.error);
      else toast.success(ts("dropped"));
    });
  }

  function handleResume(trainingId: string) {
    startTransition(async () => {
      const result = await resumeTraining(trainingId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("enrollmentResumed"));
    });
  }

  function handleWithdraw(trainingId: string) {
    startTransition(async () => {
      const result = await withdrawEnrollment(trainingId);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("enrollmentWithdrawn"));
    });
  }

  function handleViewCertificate(trainingId: string) {
    startTransition(async () => {
      const result = await getTrainingCertificateUrl(trainingId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("course")}</TableHead>
              <TableHead>{t("provider")}</TableHead>
              <TableHead>{t("duration")}</TableHead>
              <TableHead>{t("dates")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-64" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={GraduationCap}
                    title={t("noCourses")}
                    description={t("noCoursesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              courses.map((course) => {
                const enrollment = enrollmentByCourse.get(course.id) ?? null;
                return (
                  <TableRow key={course.id}>
                    <TableCell className="font-medium">{course.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {course.provider ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {course.duration ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(course.start_date)} – {formatDate(course.end_date)}
                    </TableCell>
                    <TableCell>
                      {enrollment ? (
                        <Badge variant={STATUS_BADGE_VARIANT[enrollment.status]}>
                          {ts(enrollment.status)}
                        </Badge>
                      ) : (
                        <span className="text-sm text-muted-foreground">{t("notEnrolled")}</span>
                      )}
                    </TableCell>
                    <TableCell className="space-x-2">
                      {!enrollment && (
                        <Button size="sm" disabled={isPending} onClick={() => handleEnroll(course.id)}>
                          {t("enroll")}
                        </Button>
                      )}
                      {enrollment?.status === "enrolled" && (
                        <>
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => setCompleteDialog({ course, enrollment })}
                          >
                            {t("markComplete")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleDrop(enrollment.id)}
                          >
                            {t("drop")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleWithdraw(enrollment.id)}
                          >
                            {t("withdraw")}
                          </Button>
                        </>
                      )}
                      {enrollment?.status === "completed" && (
                        <>
                          {enrollment.certificate_file_path && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleViewCertificate(enrollment.id)}
                            >
                              {t("certificate")}
                            </Button>
                          )}
                        </>
                      )}
                      {enrollment?.status === "dropped" && (
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleResume(enrollment.id)}
                        >
                          {t("resume")}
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

      {completeDialog && (
        <CompleteDialog
          course={completeDialog.course}
          enrollment={completeDialog.enrollment}
          onOpenChange={(open) => !open && setCompleteDialog(null)}
        />
      )}
    </div>
  );
}

function CompleteDialog({
  course,
  enrollment,
  onOpenChange,
}: {
  course: TrainingCourse;
  enrollment: EmployeeTraining;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const t = useTranslations("modules.training");
  const tc = useTranslations("common");

  const form = useForm({
    resolver: zodResolver(completeTrainingSchema),
    defaultValues: {
      completion_date: new Date().toISOString().slice(0, 10),
      notes: "",
    },
  });

  function onSubmit(values: CompleteTrainingInput) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("completion_date", values.completion_date);
      formData.set("notes", values.notes ?? "");
      if (file) formData.set("certificate", file);

      const result = await markTrainingComplete(enrollment.id, formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("markedComplete"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("completeDialogTitle", { name: course.name })}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="completion_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("completionDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tc("notesOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("certificateOptional")}</label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : t("markComplete")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
