"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  Building2,
  CalendarDays,
  Banknote,
  Mail,
  Puzzle,
} from "lucide-react";

const settingsNav = [
  {
    title: "Company",
    href: "/settings/company",
    icon: Building2,
    description: "Company profile, branding, and general settings",
  },
  {
    title: "Leave Policies",
    href: "/settings/leave-policies",
    icon: CalendarDays,
    description: "Configure leave types, allowances, and rules",
  },
  {
    title: "Payroll",
    href: "/settings/payroll",
    icon: Banknote,
    description: "Pay frequency, tax brackets, pension, and deductions",
  },
  {
    title: "Email Templates",
    href: "/settings/email-templates",
    icon: Mail,
    description: "Customize notification and communication emails",
  },
  {
    title: "Integrations",
    href: "/settings/integrations",
    icon: Puzzle,
    description: "Connect third-party services and payment providers",
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/settings") {
      router.replace("/settings/company");
    }
  }, [pathname, router]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your organization&apos;s configuration and preferences
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {settingsNav.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex flex-col gap-3 rounded-xl border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:border-primary/30"
              )}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2.5">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold">{item.title}</h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {item.description}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
