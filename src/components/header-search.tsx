"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { avatarColorClass } from "@/lib/avatar-color";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

type SearchPerson = {
  id: string;
  full_name: string | null;
  email: string;
  job_title: string | null;
  employee_number: string | null;
  department_name: string | null;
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

// Who this search should ever be scoped to:
// - company_admin / hr run the whole company -- no restriction, and
//   clicking a result opens the full HR profile at /employees/[id].
// - manager sees their own direct reports (plus themself), matching every
//   other manager-facing view already built in this app (Team Attendance,
//   Team Leave, etc.) -- clicking opens the read-only Company Directory
//   card instead, since /employees/[id] is admin/hr-only.
// - employee sees only themself.
// - super_admin doesn't belong to a single company at all (they manage
//   every company from /super-admin/*), so this feature doesn't apply to
//   them -- the icon simply doesn't render.
export function HeaderSearch() {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<SearchPerson[] | null>(null);
  const [canOpenProfile, setCanOpenProfile] = useState(false);
  const [available, setAvailable] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const t = useTranslations("header");

  useEffect(() => {
    function handlePointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        collapse();
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") collapse();
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function collapse() {
    setExpanded(false);
    setQuery("");
  }

  async function expand() {
    setExpanded(true);
    if (people !== null) return;

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: me } = await supabase
      .from("profiles")
      .select("role, company_id")
      .eq("id", user.id)
      .maybeSingle();
    if (!me?.company_id || me.role === "super_admin") {
      setAvailable(false);
      return;
    }
    setCanOpenProfile(me.role === "company_admin" || me.role === "hr");

    type Row = {
      id: string;
      full_name: string | null;
      email: string;
      job_title: string | null;
      employee_number: string | null;
      departments: { name: string } | null;
    };

    let listQuery = supabase
      .from("profiles")
      .select("id, full_name, email, job_title, employee_number, departments!profiles_department_id_fkey(name)")
      .eq("company_id", me.company_id);
    if (me.role === "manager") {
      listQuery = listQuery.or(`manager_id.eq.${user.id},id.eq.${user.id}`);
    } else if (me.role === "employee") {
      listQuery = listQuery.eq("id", user.id);
    }

    const { data } = await listQuery.order("full_name").limit(500).returns<Row[]>();
    setPeople(
      (data ?? []).map((row) => ({
        id: row.id,
        full_name: row.full_name,
        email: row.email,
        job_title: row.job_title,
        employee_number: row.employee_number,
        department_name: row.departments?.name ?? null,
      })),
    );
  }

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!people || q.length === 0) return [];
    return people
      .filter(
        (p) =>
          (p.full_name ?? "").toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.employee_number ?? "").toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [people, query]);

  function handleSelect(person: SearchPerson) {
    collapse();
    router.push(canOpenProfile ? `/employees/${person.id}` : `/directory?focus=${person.id}`);
  }

  if (!available) return null;

  return (
    <div ref={containerRef} className="relative flex items-center">
      {!expanded ? (
        <Button variant="ghost" size="icon" onClick={expand}>
          <Search />
          <span className="sr-only">{t("search")}</span>
        </Button>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="h-9 w-40 pl-8 transition-[width] duration-200 sm:w-64"
          />
          {query.trim().length > 0 && (
            <div className="absolute top-full right-0 left-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
              {results.length === 0 ? (
                <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                  {t("noSearchResults")}
                </p>
              ) : (
                results.map((person) => {
                  const name = person.full_name ?? person.email;
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => handleSelect(person)}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                    >
                      <Avatar size="sm">
                        <AvatarFallback className={avatarColorClass(person.id)}>
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {person.job_title ?? person.email}
                          {person.department_name ? ` · ${person.department_name}` : ""}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
