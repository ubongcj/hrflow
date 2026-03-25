"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { PayrollRun, PayrollStatus } from "@prisma/client";
import {
  DollarSign,
  TrendingUp,
  Users,
  ArrowDownCircle,
  Plus,
  Calendar,
  Eye,
  FileText,
  ChevronRight,
  Play,
} from "lucide-react";

interface PayrollSummary {
  thisMonthTotal: number;
  ytdPayroll: number;
  averageSalary: number;
  totalDeductions: number;
  thisMonthChange?: number;
  ytdChange?: number;
}

const STATUS_CONFIG: Record<
  PayrollStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "success" | "warning" | "outline" }
> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  PROCESSING: { label: "Processing", variant: "warning" },
  COMPLETED: { label: "Completed", variant: "default" },
  PAID: { label: "Paid", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
};

async function fetchPayrollRuns(): Promise<PayrollRun[]> {
  const res = await fetch("/api/payroll");
  if (!res.ok) throw new Error("Failed to fetch payroll runs");
  return res.json();
}

async function fetchPayrollSummary(): Promise<PayrollSummary> {
  const res = await fetch("/api/payroll/summary");
  if (!res.ok) throw new Error("Failed to fetch payroll summary");
  return res.json();
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default function PayrollPage() {
  const {
    data: payrollRuns = [],
    isLoading: runsLoading,
  } = useQuery({
    queryKey: ["payroll-runs"],
    queryFn: fetchPayrollRuns,
  });

  const {
    data: summary,
    isLoading: summaryLoading,
  } = useQuery({
    queryKey: ["payroll-summary"],
    queryFn: fetchPayrollSummary,
  });

  const upcomingPayDates = useMemo(() => {
    const now = new Date();
    const dates: { month: string; date: Date; status: string }[] = [];

    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 25);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const run = payrollRuns.find((r) => r.period === monthKey);

      dates.push({
        month: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
        date: d,
        status: run
          ? run.status
          : d <= now
            ? "OVERDUE"
            : "UPCOMING",
      });
    }

    return dates;
  }, [payrollRuns]);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Payroll Dashboard
          </h1>
          <p className="text-muted-foreground">
            Manage payroll processing and salary disbursement
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/payroll/payslips">
              <FileText className="mr-2 h-4 w-4" />
              Payslips
            </Link>
          </Button>
          <Button asChild>
            <Link href="/payroll/run">
              <Play className="mr-2 h-4 w-4" />
              Run Payroll
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="This Month Total"
          value={formatCurrency(summary?.thisMonthTotal ?? 0)}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
          loading={summaryLoading}
          change={summary?.thisMonthChange}
          changeLabel="vs last month"
        />
        <KpiCard
          label="YTD Payroll"
          value={formatCurrency(summary?.ytdPayroll ?? 0)}
          icon={TrendingUp}
          iconColor="text-blue-600"
          iconBg="bg-blue-100"
          loading={summaryLoading}
          change={summary?.ytdChange}
          changeLabel="vs last year"
        />
        <KpiCard
          label="Average Salary"
          value={formatCurrency(summary?.averageSalary ?? 0)}
          icon={Users}
          iconColor="text-purple-600"
          iconBg="bg-purple-100"
          loading={summaryLoading}
        />
        <KpiCard
          label="Total Deductions"
          value={formatCurrency(summary?.totalDeductions ?? 0)}
          icon={ArrowDownCircle}
          iconColor="text-red-600"
          iconBg="bg-red-100"
          loading={summaryLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Payroll Calendar */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="h-5 w-5" />
              Payroll Calendar
            </CardTitle>
            <CardDescription>Upcoming pay dates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingPayDates.map((item, i) => {
                const isPast = item.date < new Date();
                return (
                  <div
                    key={i}
                    className={`flex items-center justify-between rounded-lg border p-3 transition-colors ${
                      i === 0
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold ${
                          i === 0
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        25
                      </div>
                      <div>
                        <p className="text-sm font-medium">{item.month}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(item.date, {
                            weekday: "long",
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                    {item.status === "UPCOMING" ? (
                      <Badge variant="outline">Upcoming</Badge>
                    ) : item.status === "OVERDUE" ? (
                      <Badge variant="destructive">Not Run</Badge>
                    ) : (
                      <Badge
                        variant={
                          STATUS_CONFIG[item.status as PayrollStatus]?.variant ??
                          "outline"
                        }
                      >
                        {STATUS_CONFIG[item.status as PayrollStatus]?.label ??
                          item.status}
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent Payroll Runs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Recent Payroll Runs</CardTitle>
                <CardDescription>
                  History of payroll processing
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/payroll/run">
                  <Plus className="mr-2 h-4 w-4" />
                  New Run
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {runsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : payrollRuns.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <DollarSign className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="text-lg font-semibold">No payroll runs yet</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  Start your first payroll run to process employee salaries.
                </p>
                <Button asChild>
                  <Link href="/payroll/run">
                    <Play className="mr-2 h-4 w-4" />
                    Run Payroll
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Period</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Employees</TableHead>
                      <TableHead className="text-right">Total Gross</TableHead>
                      <TableHead className="text-right">Total Net</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payrollRuns.map((run) => {
                      const config = STATUS_CONFIG[run.status];
                      const [year, month] = run.period.split("-");
                      const periodLabel = `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;

                      return (
                        <TableRow key={run.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{periodLabel}</p>
                              <p className="text-xs text-muted-foreground">
                                Pay date: {formatDate(run.payDate)}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={config.variant}>
                              {config.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {run.employeeCount}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(run.totalGross)}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatCurrency(run.totalNet)}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" asChild>
                              <Link href={`/payroll/${run.id}`}>
                                <Eye className="mr-1 h-4 w-4" />
                                View
                                <ChevronRight className="ml-1 h-4 w-4" />
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
