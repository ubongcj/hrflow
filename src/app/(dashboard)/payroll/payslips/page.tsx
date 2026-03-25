"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { PayrollItem, Employee } from "@prisma/client";
import {
  ArrowLeft,
  Download,
  FileText,
  Search,
  Calendar,
  DollarSign,
} from "lucide-react";
import Link from "next/link";

type PayslipItem = PayrollItem & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
  payrollRun: {
    period: string;
    payDate: string;
    status: string;
  };
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

async function fetchPayslips(params: {
  search?: string;
  period?: string;
}): Promise<PayslipItem[]> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set("search", params.search);
  if (params.period && params.period !== "ALL")
    searchParams.set("period", params.period);
  const res = await fetch(`/api/payroll/payslips?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch payslips");
  return res.json();
}

async function fetchAvailablePeriods(): Promise<string[]> {
  const res = await fetch("/api/payroll/periods");
  if (!res.ok) throw new Error("Failed to fetch periods");
  return res.json();
}

function formatPeriod(period: string): string {
  const [year, month] = period.split("-");
  return `${MONTHS[parseInt(month) - 1]} ${year}`;
}

function downloadPayslip(payslipId: string) {
  window.open(`/api/payroll/payslips/${payslipId}/download`, "_blank");
}

export default function PayslipsPage() {
  const { data: session } = useSession();
  const isAdmin =
    session?.user?.role === "HR_ADMIN" ||
    session?.user?.role === "SUPER_ADMIN" ||
    session?.user?.role === "PAYROLL_ACCOUNTANT";

  const [searchQuery, setSearchQuery] = useState("");
  const [periodFilter, setPeriodFilter] = useState<string>("ALL");

  const { data: payslips = [], isLoading: payslipsLoading } = useQuery({
    queryKey: ["payslips", searchQuery, periodFilter],
    queryFn: () =>
      fetchPayslips({
        search: searchQuery || undefined,
        period: periodFilter,
      }),
  });

  const { data: periods = [] } = useQuery({
    queryKey: ["payroll-periods"],
    queryFn: fetchAvailablePeriods,
  });

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/payroll">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Payslips</h1>
            <p className="text-muted-foreground">
              {isAdmin
                ? "View and download payslips for all employees"
                : "View and download your payslips"}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            {isAdmin && (
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by employee name or ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            )}
            <Select value={periodFilter} onValueChange={setPeriodFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <Calendar className="mr-2 h-4 w-4" />
                <SelectValue placeholder="All Periods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Periods</SelectItem>
                {periods.map((period) => (
                  <SelectItem key={period} value={period}>
                    {formatPeriod(period)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(searchQuery || periodFilter !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setPeriodFilter("ALL");
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Payslips */}
      {payslipsLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-9 w-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : payslips.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileText className="mb-4 h-16 w-16 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No payslips found</h3>
            <p className="text-sm text-muted-foreground">
              {searchQuery || periodFilter !== "ALL"
                ? "Try adjusting your filters"
                : "Payslips will appear here after payroll is processed."}
            </p>
          </CardContent>
        </Card>
      ) : isAdmin ? (
        /* Admin Table View */
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">All Payslips</CardTitle>
            <CardDescription>
              {payslips.length} payslip{payslips.length !== 1 ? "s" : ""} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Pay Date</TableHead>
                    <TableHead className="text-right">Gross Pay</TableHead>
                    <TableHead className="text-right">Deductions</TableHead>
                    <TableHead className="text-right">Net Pay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payslips.map((payslip) => (
                    <TableRow key={payslip.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {payslip.employee.firstName}{" "}
                            {payslip.employee.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {payslip.employee.employeeId}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatPeriod(payslip.payrollRun.period)}
                      </TableCell>
                      <TableCell>
                        {formatDate(payslip.payrollRun.payDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(payslip.grossPay)}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatCurrency(payslip.totalDeductions)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600">
                        {formatCurrency(payslip.netPay)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            payslip.payrollRun.status === "PAID"
                              ? "success"
                              : "secondary"
                          }
                        >
                          {payslip.payrollRun.status === "PAID"
                            ? "Paid"
                            : "Processed"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadPayslip(payslip.id)}
                        >
                          <Download className="mr-1 h-4 w-4" />
                          PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Employee Card View */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {payslips.map((payslip) => {
            const [year, month] = payslip.payrollRun.period.split("-");
            return (
              <Card
                key={payslip.id}
                className="transition-shadow hover:shadow-md"
              >
                <CardContent className="p-6">
                  <div className="mb-4 flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <div className="text-center">
                          <p className="text-xs font-bold leading-none">
                            {MONTH_SHORT[parseInt(month) - 1]}
                          </p>
                          <p className="text-[10px] leading-none">{year}</p>
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold">
                          {formatPeriod(payslip.payrollRun.period)}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Paid {formatDate(payslip.payrollRun.payDate)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        payslip.payrollRun.status === "PAID"
                          ? "success"
                          : "secondary"
                      }
                    >
                      {payslip.payrollRun.status === "PAID"
                        ? "Paid"
                        : "Processed"}
                    </Badge>
                  </div>

                  <div className="mb-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Gross Pay</span>
                      <span>{formatCurrency(payslip.grossPay)}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Deductions</span>
                      <span className="text-red-600">
                        -{formatCurrency(payslip.totalDeductions)}
                      </span>
                    </div>
                    <div className="border-t pt-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Net Pay</span>
                        <span className="text-lg font-bold text-emerald-600">
                          {formatCurrency(payslip.netPay)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => downloadPayslip(payslip.id)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download Payslip
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
