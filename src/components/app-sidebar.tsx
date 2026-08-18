"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Building,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Clock,
  LayoutDashboard,
  Network,
  UserRound,
  Users,
} from "lucide-react"

import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { Profile } from "@/lib/supabase/get-profile"

const MAIN_NAV = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "My Attendance", url: "/attendance", icon: CalendarClock },
  { title: "My Leave", url: "/leave", icon: CalendarDays },
]

const COMPANY_NAV = [
  { title: "Company Profile", url: "/company/profile", icon: Building2 },
  { title: "Branches", url: "/company/branches", icon: Building },
  { title: "Departments", url: "/company/departments", icon: Network },
  { title: "Shifts", url: "/company/shifts", icon: Clock },
  { title: "Leave Types", url: "/company/leave-types", icon: CalendarDays },
]

const EMPLOYEES_NAV = [
  { title: "Employee Directory", url: "/employees", icon: UserRound },
  { title: "Team Attendance", url: "/attendance/team", icon: CalendarClock },
]

const APPROVALS_NAV = [
  { title: "Leave Approvals", url: "/leave/team", icon: CalendarCheck },
]

const SUPER_ADMIN_NAV = [
  { title: "Companies", url: "/super-admin/companies", icon: Building2 },
  { title: "Users", url: "/super-admin/users", icon: Users },
]

export function AppSidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname()

  const showCompanyNav =
    profile.role === "company_admin" || profile.role === "hr"
  const showSuperAdminNav = profile.role === "super_admin"
  const showApprovalsNav =
    profile.role === "company_admin" ||
    profile.role === "hr" ||
    profile.role === "manager"

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">HR Solutions</span>
                <span className="truncate text-xs text-muted-foreground">
                  HR Management
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {MAIN_NAV.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={pathname === item.url}
                    tooltip={item.title}
                    render={<Link href={item.url} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>Employees</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {EMPLOYEES_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={item.title}
                      render={<Link href={item.url} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showApprovalsNav && (
          <SidebarGroup>
            <SidebarGroupLabel>Team</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {APPROVALS_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={item.title}
                      render={<Link href={item.url} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showCompanyNav && (
          <SidebarGroup>
            <SidebarGroupLabel>Company</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {COMPANY_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname === item.url}
                      tooltip={item.title}
                      render={<Link href={item.url} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showSuperAdminNav && (
          <SidebarGroup>
            <SidebarGroupLabel>Platform</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {SUPER_ADMIN_NAV.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname.startsWith(item.url)}
                      tooltip={item.title}
                      render={<Link href={item.url} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <NavUser profile={profile} />
      </SidebarFooter>
    </Sidebar>
  )
}
