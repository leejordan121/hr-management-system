"use client";

import { Search, SearchX, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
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
import type { UserRole } from "@/lib/supabase/get-profile";
import type { VariantProps } from "class-variance-authority";

const ROLE_VALUES: UserRole[] = ["super_admin", "company_admin", "hr", "manager", "employee"];
const ALL_ROLES = "all";

export type PlatformUser = {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  company: { id: string; name: string } | null;
};

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const ROLE_BADGE_VARIANT: Record<UserRole, BadgeVariant> = {
  super_admin: "default",
  company_admin: "secondary",
  hr: "secondary",
  manager: "outline",
  employee: "outline",
};

export function UsersManager({
  users,
  initialQuery,
  initialRole,
}: {
  users: PlatformUser[];
  initialQuery?: string;
  initialRole?: UserRole;
}) {
  const t = useTranslations("modules.superAdmin.users");
  const tc = useTranslations("common");
  const tRole = useTranslations("statusLabels.role");
  const [query, setQuery] = useState(initialQuery ?? "");
  const [roleFilter, setRoleFilter] = useState<string>(initialRole ?? ALL_ROLES);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((user) => roleFilter === ALL_ROLES || user.role === roleFilter)
      .filter((user) => {
        if (!q) return true;
        return [user.full_name, user.email, user.company?.name]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(q));
      });
  }, [users, query, roleFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          items={{
            [ALL_ROLES]: t("allRoles"),
            ...Object.fromEntries(ROLE_VALUES.map((r) => [r, tRole(r)])),
          }}
          value={roleFilter}
          onValueChange={(value) => value && setRoleFilter(value)}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_ROLES}>{t("allRoles")}</SelectItem>
            {ROLE_VALUES.map((r) => (
              <SelectItem key={r} value={r}>
                {tRole(r)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("email")}</TableHead>
              <TableHead>{t("role")}</TableHead>
              <TableHead>{t("company")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("joined")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={users.length === 0 ? Users : SearchX}
                    title={users.length === 0 ? t("noUsersTitle") : t("noMatchesTitle")}
                    description={
                      users.length === 0
                        ? t("noUsersDescription")
                        : t("noMatchesDescription")
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    {user.full_name ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {user.email}
                  </TableCell>
                  <TableCell>
                    <Badge variant={ROLE_BADGE_VARIANT[user.role]}>
                      {tRole(user.role)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.company ? (
                      <Link
                        href={`/super-admin/companies/${user.company.id}`}
                        className="hover:underline"
                      >
                        {user.company.name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.is_active ? "success" : "outline"}>
                      {user.is_active ? tc("active") : tc("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(user.created_at).toLocaleDateString()}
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
