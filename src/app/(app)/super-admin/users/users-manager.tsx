"use client";

import { Search, SearchX, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
}: {
  users: PlatformUser[];
  initialQuery?: string;
}) {
  const t = useTranslations("modules.superAdmin.users");
  const tc = useTranslations("common");
  const tRole = useTranslations("statusLabels.role");
  const [query, setQuery] = useState(initialQuery ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      [user.full_name, user.email, user.company?.name]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(q)),
    );
  }, [users, query]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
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
