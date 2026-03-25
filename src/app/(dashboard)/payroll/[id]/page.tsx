"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
  TableFooter,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { PayrollRun, PayrollItem, PayrollStatus, Employee } from "@prisma/client";
import {
  ArrowLeft,
  Download,
  FileText,
  CheckCircle2,
  Send,
  Users,
  DollarSign,
  Loader2,
  ArrowDownCircle,
  Banknote,
} from "lucide-react";

type PayrollRunDetail = PayrollRun & {
  items: (PayrollItem & {
    employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
  })[];
};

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

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

async function fetchPayrollRun(id: string): Promise<PayrollRunDetail> {
  const res = await fetch(`/api/payroll/${id}`);
  if (!res.ok) throw new Error("Failed to fetch payroll run");
  return res.json();
}

function exportToCSV(run: PayrollRunDetail) {
  const headers = [
    "Employee ID",
    "Name",
    "Basic Salary",
    "Housing",
    "Transport",
    "Medical",
    "Overtime",
    "Other Allowances",
    "Gross Pay",
    "PAYE",
    "Pension",
    "NHF",
    "NHIS",
    "Loan Deduction",
    "Other Deductions",
    "Total Deductions",
    "Net Pay",
  ];

  const rows = run.items.map((item) => [
    item.employee.employeeId,
    `${item.employee.firstName} ${item.employee.lastName}`,
    item.basicSalary,
    item.housingAllowance,
    item.transportAllowance,
    item.medicalAllowance,
    item.overtime,
    item.otherAllowances,
    item.grossPay,
    item.paye,
    item.pension,
    item.nhf,
    item.nhis,
    item.loanDeduction,
    item.otherDeductions,
    item.totalDeductions,
    item.netPay,
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `payroll-${run.period}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PayrollRunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();

  const {
    data: run,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["payroll-run", id],
    queryFn: () => fetchPayrollRun(id),
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/payroll/${id}/approve`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to approve payroll");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payroll-run", id] });
    },
  });

  const disburseMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/payroll/${id}/disburse`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to disburse payroll");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payroll-run", id] });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6 lg:p-8">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error || !run) {
    return (
      <div className="mx-auto max-w-6xl p-4 md:p-6 lg:p-8">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-lg font-semibold text-destructive">
              Error loading payroll run
            </p>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error
                ? error.message
                : "The payroll run could not be loaded."}
            </p>
            <Button variant="outline" className="mt-4" asChild>
              <Link href="/payroll">Back to Payroll</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [year, month] = run.period.split("-");
  const periodLabel = `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
  const config = STATUS_CONFIG[run.status];
  const totalDeductions =
    run.totalTax + run.totalPension + run.totalNhf + run.totalNhis;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/payroll">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">
                Payroll - {periodLabel}
              </h1>
              <Badge variant={config.variant}>{config.label}</Badge>
            </div>
            <div className="mt-1 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span>Pay Date: {formatDate(run.payDate)}</span>
              {run.processedBy && (
                <span>Processed by: {run.processedBy}</span>
              )}
              {run.processedAt && (
                <span>Processed: {formatDate(run.processedAt)}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToCSV(run)}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.open(`/api/payroll/${id}/export-pdf`, "_blank")
            }
          >
            <FileText className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
          {run.status === "COMPLETED" && (
            <Button
              size="sm"
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
            >
              {approveMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Approve
            </Button>
          )}
          {(run.status === "COMPLETED" || run.status === "PAID") &&
            run.status !== "PAID" && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => disburseMutation.mutate()}
                disabled={disburseMutation.isPending}
              >
                {disburseMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}
                Disburse
              </Button>
            )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-emerald-100 p-2.5 dark:bg-emerald-950">
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Gross</p>
                <p className="text-lg font-bold">
                  {formatCurrency(run.totalGross)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-red-100 p-2.5 dark:bg-red-950">
                <ArrowDownCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Total Deductions
                </p>
                <p className="text-lg font-bold">
                  {formatCurrency(totalDeductions)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2.5 dark:bg-blue-950">
                <Banknote className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Net</p>
                <p className="text-lg font-bold">
                  {formatCurrency(run.totalNet)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-100 p-2.5 dark:bg-purple-950">
                <Users className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Employees</p>
                <p className="text-lg font-bold">{run.employeeCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Deduction Breakdown */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="bg-muted/30">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total PAYE</p>
            <p className="text-base font-bold">
              {formatCurrency(run.totalTax)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-muted/30">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total Pension</p>
            <p className="text-base font-bold">
              {formatCurrency(run.totalPension)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-muted/30">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total NHF</p>
            <p className="text-base font-bold">
              {formatCurrency(run.totalNhf)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-muted/30">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Total NHIS</p>
            <p className="text-base font-bold">
              {formatCurrency(run.totalNhis)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Breakdown Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Employee Breakdown</CardTitle>
          <CardDescription>
            Detailed salary breakdown for each employee
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="w-full">
            <div className="min-w-[1100px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 bg-background">
                      Employee
                    </TableHead>
                    <TableHead className="text-right">Basic</TableHead>
                    <TableHead className="text-right">Allowances</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">PAYE</TableHead>
                    <TableHead className="text-right">Pension</TableHead>
                    <TableHead className="text-right">NHF</TableHead>
                    <TableHead className="text-right">NHIS</TableHead>
                    <TableHead className="text-right">Other Ded.</TableHead>
                    <TableHead className="text-right font-semibold">
                      Net Pay
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {run.items.map((item) => {
                    const allowances =
                      item.housingAllowance +
                      item.transportAllowance +
                      item.medicalAllowance +
                      item.otherAllowances +
                      item.overtime;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="sticky left-0 bg-background">
                          <div>
                            <p className="font-medium">
                              {item.employee.firstName} {item.employee.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.employee.employeeId}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.basicSalary)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(allowances)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(item.grossPay)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.paye)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.pension)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.nhf)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.nhis)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(
                            item.loanDeduction + item.otherDeductions
                          )}
                        </TableCell>
                        <TableCell className="text-right font-bold text-emerald-600">
                          {formatCurrency(item.netPay)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow className="font-bold">
                    <TableCell className="sticky left-0 bg-muted/50">
                      TOTAL ({run.items.length} employees)
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(
                        run.items.reduce((s, i) => s + i.basicSalary, 0)
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(
                        run.items.reduce(
                          (s, i) =>
                            s +
                            i.housingAllowance +
                            i.transportAllowance +
                            i.medicalAllowance +
                            i.otherAllowances +
                            i.overtime,
                          0
                        )
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(run.totalGross)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(run.totalTax)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(run.totalPension)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(run.totalNhf)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(run.totalNhis)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(
                        run.items.reduce(
                          (s, i) => s + i.loanDeduction + i.otherDeductions,
                          0
                        )
                      )}
                    </TableCell>
                    <TableCell className="text-right text-emerald-600">
                      {formatCurrency(run.totalNet)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {run.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{run.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
