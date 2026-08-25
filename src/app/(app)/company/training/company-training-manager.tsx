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
import { Textarea } from "@/components/ui/textarea";
import {
  EMPLOYEE_TRAINING_STATUS_LABELS,
  type EmployeeTrainingStatus,
  type TrainingCourse,
} from "@/lib/types/training";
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
  return (
    <Tabs defaultValue="courses">
      <TabsList>
        <TabsTrigger value="courses">Courses</TabsTrigger>
        <TabsTrigger value="records">Training Records</TabsTrigger>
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
          New course
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Instructor</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={GraduationCap}
                    title="No training courses yet"
                    description="Create a course so employees can enroll in it."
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
                      {course.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(course)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await setCourseActive(course.id, !course.is_active);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(course.is_active ? "Course deactivated" : "Course activated");
                            })
                          }
                        >
                          {course.is_active ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingCourse(course)}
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

      <CourseFormDialog
        key={editingCourse?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        course={editingCourse}
      />

      <Dialog open={!!deletingCourse} onOpenChange={(open) => !open && setDeletingCourse(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete course</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingCourse?.name}</strong>? If any employee has enrolled in it,
            it will be deactivated instead so their training record is preserved.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCourse(null)} disabled={isPending}>
              Cancel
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
                    toast.success("Course removed");
                    setDeletingCourse(null);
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

function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: TrainingCourse | null;
}) {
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
      toast.success(course ? "Course updated" : "Course created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{course ? "Edit course" : "New course"}</DialogTitle>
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
                  <FormLabel>Course name</FormLabel>
                  <FormControl>
                    <Input placeholder="Advanced Excel" {...field} />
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
                    <FormLabel>Instructor</FormLabel>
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
                    <FormLabel>Provider</FormLabel>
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
                    <FormLabel>Duration</FormLabel>
                    <FormControl>
                      <Input placeholder="2 days" {...field} />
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
                    <FormLabel>Cost</FormLabel>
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
                    <FormLabel>Start date (optional)</FormLabel>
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
                    <FormLabel>End date (optional)</FormLabel>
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
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : course ? "Save changes" : "Create course"}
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
        toast.success("Employee enrolled");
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
            <SelectValue placeholder="Choose a course" />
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
            <SelectValue placeholder="Choose an employee" />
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
          Enroll
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Completion date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Award}
                    title="No training records yet"
                    description="Enroll an employee above, or they can self-enroll from My Training."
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
                      {EMPLOYEE_TRAINING_STATUS_LABELS[r.status]}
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
                        Certificate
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
