"use client";

import { Mail, Phone, Search, SearchX, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarColorClass } from "@/lib/avatar-color";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Branch, Department } from "@/lib/types/company";

import type { DirectoryPerson } from "./page";

const ALL = "__all__";

const ROLE_LABELS: Record<DirectoryPerson["role"], string> = {
  super_admin: "Super Admin",
  company_admin: "Company Admin",
  hr: "HR",
  manager: "Manager",
  employee: "Employee",
};

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function DirectoryManager({
  people,
  departments,
  branches,
}: {
  people: DirectoryPerson[];
  departments: Department[];
  branches: Branch[];
}) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState(ALL);
  const [branchFilter, setBranchFilter] = useState(ALL);
  const [viewingPerson, setViewingPerson] = useState<DirectoryPerson | null>(null);

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return people.filter((person) => {
      const name = person.full_name ?? person.email;
      if (
        query &&
        !name.toLowerCase().includes(query) &&
        !person.email.toLowerCase().includes(query) &&
        !person.job_title?.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (departmentFilter !== ALL && person.department_id !== departmentFilter) return false;
      if (branchFilter !== ALL && person.branch_id !== branchFilter) return false;
      return true;
    });
  }, [people, search, departmentFilter, branchFilter]);

  const departmentItems = useMemo<Record<string, string>>(
    () => ({ [ALL]: "All departments", ...Object.fromEntries(departments.map((d) => [d.id, d.name])) }),
    [departments],
  );
  const branchItems = useMemo<Record<string, string>>(
    () => ({ [ALL]: "All branches", ...Object.fromEntries(branches.map((b) => [b.id, b.name])) }),
    [branches],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name, email, title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 pl-8"
          />
        </div>
        <Select items={departmentItems} value={departmentFilter} onValueChange={(v) => setDepartmentFilter(v ?? ALL)}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(departmentItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select items={branchItems} value={branchFilter} onValueChange={(v) => setBranchFilter(v ?? ALL)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(branchItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={people.length === 0 ? Users : SearchX}
          title={people.length === 0 ? "No one to show yet" : "No matches"}
          description={
            people.length === 0
              ? "Your colleagues will show up here once they're added."
              : "Try a different search term or filter."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((person) => {
            const name = person.full_name ?? person.email;
            return (
              <button
                key={person.id}
                type="button"
                onClick={() => setViewingPerson(person)}
                className="flex flex-col items-center gap-2 rounded-lg border bg-card p-4 text-center shadow-sm transition-colors hover:bg-accent"
              >
                <Avatar size="lg">
                  <AvatarImage src={person.avatar_url ?? undefined} alt={name} />
                  <AvatarFallback className={avatarColorClass(person.id)}>{initials(name)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{name}</p>
                  <p className="text-xs text-muted-foreground">{person.job_title ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">
                    {person.departments?.name ?? "—"}
                    {person.branches?.name ? ` • ${person.branches.name}` : ""}
                  </p>
                </div>
                {(person.role === "manager" || person.role === "hr" || person.role === "company_admin") && (
                  <Badge variant="secondary">{ROLE_LABELS[person.role]}</Badge>
                )}
              </button>
            );
          })}
        </div>
      )}

      {viewingPerson && (
        <PersonDetailDialog
          person={viewingPerson}
          manager={viewingPerson.manager_id ? (peopleById.get(viewingPerson.manager_id) ?? null) : null}
          directReportsCount={people.filter((p) => p.manager_id === viewingPerson.id).length}
          onOpenChange={(open) => !open && setViewingPerson(null)}
        />
      )}
    </div>
  );
}

function PersonDetailDialog({
  person,
  manager,
  directReportsCount,
  onOpenChange,
}: {
  person: DirectoryPerson;
  manager: DirectoryPerson | null;
  directReportsCount: number;
  onOpenChange: (open: boolean) => void;
}) {
  const name = person.full_name ?? person.email;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <Avatar size="lg">
            <AvatarImage src={person.avatar_url ?? undefined} alt={name} />
            <AvatarFallback className={avatarColorClass(person.id)}>{initials(name)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{person.job_title ?? "—"}</p>
            <p className="text-sm text-muted-foreground">
              {person.departments?.name ?? "—"}
              {person.branches?.name ? ` • ${person.branches.name}` : ""}
            </p>
          </div>
        </div>
        <div className="space-y-1 text-sm">
          <a href={`mailto:${person.email}`} className="flex items-center gap-2 hover:underline">
            <Mail className="size-4 text-muted-foreground" />
            {person.email}
          </a>
          {person.phone && (
            <a href={`tel:${person.phone}`} className="flex items-center gap-2 hover:underline">
              <Phone className="size-4 text-muted-foreground" />
              {person.phone}
            </a>
          )}
        </div>
        <div className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Reports to</span>
            <span>{manager ? (manager.full_name ?? manager.email) : "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Direct reports</span>
            <span>{directReportsCount}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
