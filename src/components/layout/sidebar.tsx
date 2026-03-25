"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  KanbanSquare,
  Users,
  UserCircle,
  Network,
  FileText,
  CalendarDays,
  DollarSign,
  PlayCircle,
  History,
  Receipt,
  Star,
  ClipboardList,
  Target,
  GraduationCap,
  BarChart3,
  Settings,
  ChevronDown,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export type UserRole = "admin" | "hr_manager" | "manager" | "employee";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}

interface NavSection {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items?: NavItem[];
  href?: string;
  roles?: UserRole[];
}

const navigation: NavSection[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
  },
  {
    label: "Recruitment",
    icon: Briefcase,
    roles: ["admin", "hr_manager"],
    items: [
      { label: "Jobs", href: "/recruitment/jobs", icon: Briefcase, roles: ["admin", "hr_manager"] },
      { label: "Pipeline", href: "/recruitment/pipeline", icon: KanbanSquare, roles: ["admin", "hr_manager"] },
      { label: "Candidates", href: "/recruitment/candidates", icon: Users, roles: ["admin", "hr_manager"] },
    ],
  },
  {
    label: "People",
    icon: UserCircle,
    items: [
      { label: "Employees", href: "/people/employees", icon: Users },
      { label: "Org Chart", href: "/people/org-chart", icon: Network },
      { label: "Documents", href: "/people/documents", icon: FileText },
    ],
  },
  {
    label: "Leave & Attendance",
    icon: CalendarDays,
    href: "/leave-attendance",
  },
  {
    label: "Payroll",
    icon: DollarSign,
    roles: ["admin", "hr_manager"],
    items: [
      { label: "Run Payroll", href: "/payroll/run", icon: PlayCircle, roles: ["admin", "hr_manager"] },
      { label: "History", href: "/payroll/history", icon: History, roles: ["admin", "hr_manager"] },
      { label: "Payslips", href: "/payroll/payslips", icon: Receipt },
    ],
  },
  {
    label: "Performance",
    icon: Star,
    items: [
      { label: "Reviews", href: "/performance/reviews", icon: ClipboardList },
      { label: "Goals", href: "/performance/goals", icon: Target },
      { label: "Training", href: "/performance/training", icon: GraduationCap },
    ],
  },
  {
    label: "Reports",
    icon: BarChart3,
    href: "/reports",
    roles: ["admin", "hr_manager", "manager"],
  },
  {
    label: "Settings",
    icon: Settings,
    href: "/settings",
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  userRole?: UserRole;
}

function canAccess(roles: UserRole[] | undefined, userRole: UserRole): boolean {
  if (!roles || roles.length === 0) return true;
  return roles.includes(userRole);
}

export function Sidebar({ open, onClose, userRole = "admin" }: SidebarProps) {
  const pathname = usePathname();
  const [expandedSections, setExpandedSections] = React.useState<Set<string>>(
    new Set()
  );

  React.useEffect(() => {
    navigation.forEach((section) => {
      if (section.items) {
        const isActive = section.items.some((item) =>
          pathname.startsWith(item.href)
        );
        if (isActive) {
          setExpandedSections((prev) => new Set(prev).add(section.label));
        }
      }
    });
  }, [pathname]);

  const toggleSection = (label: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  };

  const filteredNav = navigation.filter((section) =>
    canAccess(section.roles, userRole)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b border-border px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <span className="text-sm font-bold text-primary-foreground">HR</span>
        </div>
        <span className="text-lg font-bold text-foreground">HRFlow</span>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto lg:hidden"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
          <span className="sr-only">Close sidebar</span>
        </Button>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="flex flex-col gap-1">
          {filteredNav.map((section) => {
            const Icon = section.icon;
            const isExpanded = expandedSections.has(section.label);

            // Single link (no sub-items)
            if (section.href && !section.items) {
              const isActive = pathname === section.href || pathname.startsWith(section.href + "/");
              return (
                <Link
                  key={section.label}
                  href={section.href}
                  onClick={() => onClose()}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {section.label}
                </Link>
              );
            }

            // Collapsible section
            const filteredItems = section.items?.filter((item) =>
              canAccess(item.roles, userRole)
            );

            if (!filteredItems || filteredItems.length === 0) return null;

            return (
              <div key={section.label}>
                <button
                  onClick={() => toggleSection(section.label)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                    filteredItems.some((item) => pathname.startsWith(item.href))
                      ? "text-accent-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {section.label}
                  <ChevronDown
                    className={cn(
                      "ml-auto h-4 w-4 shrink-0 transition-transform",
                      isExpanded && "rotate-180"
                    )}
                  />
                </button>
                {isExpanded && (
                  <div className="ml-4 mt-1 flex flex-col gap-1 border-l border-border pl-3">
                    {filteredItems.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive =
                        pathname === item.href ||
                        pathname.startsWith(item.href + "/");
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => onClose()}
                          className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                            isActive
                              ? "bg-accent text-accent-foreground font-medium"
                              : "text-muted-foreground"
                          )}
                        >
                          <ItemIcon className="h-3.5 w-3.5 shrink-0" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <Separator />
      <div className="p-4">
        <p className="text-xs text-muted-foreground text-center">
          HRFlow v1.0
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-background border-r border-border transition-transform duration-300 ease-in-out lg:hidden",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-background">
        {sidebarContent}
      </aside>
    </>
  );
}
