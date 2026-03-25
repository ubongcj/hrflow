"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import {
  UserPlus,
  UserMinus,
  FileText,
  DollarSign,
  CalendarCheck,
  Shield,
  type LucideIcon,
} from "lucide-react";

interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  performedBy: string;
  performedByName?: string;
  createdAt: string;
}

const actionIcons: Record<string, LucideIcon> = {
  CREATE_EMPLOYEE: UserPlus,
  TERMINATE_EMPLOYEE: UserMinus,
  APPROVE_LEAVE: CalendarCheck,
  RUN_PAYROLL: DollarSign,
  UPLOAD_DOCUMENT: FileText,
  UPDATE_ROLE: Shield,
};

const actionColors: Record<string, string> = {
  CREATE_EMPLOYEE: "bg-emerald-500/10 text-emerald-600",
  TERMINATE_EMPLOYEE: "bg-red-500/10 text-red-600",
  APPROVE_LEAVE: "bg-blue-500/10 text-blue-600",
  RUN_PAYROLL: "bg-amber-500/10 text-amber-600",
  UPLOAD_DOCUMENT: "bg-violet-500/10 text-violet-600",
  UPDATE_ROLE: "bg-orange-500/10 text-orange-600",
};

function ActivitySkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RecentActivity() {
  const { data, isLoading } = useQuery<AuditLogEntry[]>({
    queryKey: ["audit-logs", "recent"],
    queryFn: async () => {
      const res = await fetch("/api/audit-logs?limit=10&sortOrder=desc");
      if (!res.ok) throw new Error("Failed to fetch audit logs");
      const json = await res.json();
      return json.data ?? json;
    },
  });

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <ActivitySkeleton />
        ) : !data || data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No recent activity to display.
          </p>
        ) : (
          <div className="space-y-4">
            {data.map((entry) => {
              const Icon = actionIcons[entry.action] ?? FileText;
              const colorClass =
                actionColors[entry.action] ??
                "bg-muted text-muted-foreground";

              return (
                <div key={entry.id} className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${colorClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm leading-snug">
                      {entry.description}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {entry.performedByName ?? entry.performedBy}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    {entry.entityType}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
