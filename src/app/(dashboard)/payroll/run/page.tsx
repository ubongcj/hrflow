"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Employee, PayrollRun, PayrollItem } from "@prisma/client";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Users,
  DollarSign,
  AlertCircle,
  Play,
  FileCheck,
  Send,
} from "lucide-react";

type EmployeeWithSalary = Pick<
  Employee,
  | "id"
  | "employeeId"
  | "firstName"
  | "lastName"
  | "basicSalary"
  | "housingAllowance"
  | "transportAllowance"
  | "medicalAllowance"
  | "departmentId"
> & {
  department?: { name: string };
  position?: { title: string } | null;
};

type PayrollRunWithItems = PayrollRun & {
  items: (PayrollItem & {
    employee: Pick<Employee, "firstName" | "lastName" | "employeeId">;
  })[];
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STEPS = [
  { id: 1, label: "Period", icon: "1" },
  { id: 2, label: "Employees", icon: "2" },
  { id: 3, label: "Processing", icon: "3" },
  { id: 4, label: "Review", icon: "4" },
  { id: 5, label: "Finalize", icon: "5" },
];

async function fetchEmployees(): Promise<EmployeeWithSalary[]> {
  const res = await fetch("/api/employees?status=ACTIVE&fields=salary");
  if (!res.ok) throw new Error("Failed to fetch employees");
  return res.json();
}

async function createPayrollRun(data: {
  period: string;
  startDate: string;
  endDate: string;
  payDate: string;
  employeeIds: string[];
}): Promise<PayrollRun> {
  const res = await fetch("/api/payroll", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || "Failed to create payroll run");
  }
  return res.json();
}

async function processPayroll(id: string): Promise<PayrollRunWithItems> {
  const res = await fetch(`/api/payroll/${id}/process`, { method: "POST" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || "Failed to process payroll");
  }
  return res.json();
}

async function approvePayroll(id: string): Promise<PayrollRun> {
  const res = await fetch(`/api/payroll/${id}/approve`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to approve payroll");
  return res.json();
}

async function disbursePayroll(id: string): Promise<PayrollRun> {
  const res = await fetch(`/api/payroll/${id}/disburse`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to disburse payroll");
  return res.json();
}

export default function RunPayrollPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [currentStep, setCurrentStep] = useState(1);
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [payDate, setPayDate] = useState(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-25`
  );
  const [selectedEmployees, setSelectedEmployees] = useState<Set<string>>(
    new Set()
  );
  const [payrollRunId, setPayrollRunId] = useState<string | null>(null);
  const [processedResult, setProcessedResult] =
    useState<PayrollRunWithItems | null>(null);
  const [processingProgress, setProcessingProgress] = useState(0);

  const period = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const startDate = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-01`;
  const endDate = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-${new Date(selectedYear, selectedMonth + 1, 0).getDate()}`;

  const { data: employees = [], isLoading: employeesLoading } = useQuery({
    queryKey: ["employees-salary"],
    queryFn: fetchEmployees,
    enabled: currentStep >= 2,
  });

  const createMutation = useMutation({
    mutationFn: createPayrollRun,
    onSuccess: (data) => {
      setPayrollRunId(data.id);
      setCurrentStep(3);
      startProcessing(data.id);
    },
  });

  const processMutation = useMutation({
    mutationFn: processPayroll,
    onSuccess: (data) => {
      setProcessedResult(data);
      setProcessingProgress(100);
      setTimeout(() => setCurrentStep(4), 500);
    },
  });

  const approveMutation = useMutation({
    mutationFn: approvePayroll,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payroll-runs"] });
    },
  });

  const disburseMutation = useMutation({
    mutationFn: disbursePayroll,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payroll-runs"] });
      router.push(`/payroll/${payrollRunId}`);
    },
  });

  const startProcessing = (id: string) => {
    setProcessingProgress(0);
    const interval = setInterval(() => {
      setProcessingProgress((prev) => {
        if (prev >= 85) {
          clearInterval(interval);
          return 85;
        }
        return prev + Math.random() * 15;
      });
    }, 300);

    processMutation.mutate(id);
  };

  const toggleEmployee = (id: string) => {
    setSelectedEmployees((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedEmployees.size === employees.length) {
      setSelectedEmployees(new Set());
    } else {
      setSelectedEmployees(new Set(employees.map((e) => e.id)));
    }
  };

  const totalPreviewGross = useMemo(() => {
    return employees
      .filter((e) => selectedEmployees.has(e.id))
      .reduce(
        (sum, e) =>
          sum +
          e.basicSalary +
          e.housingAllowance +
          e.transportAllowance +
          e.medicalAllowance,
        0
      );
  }, [employees, selectedEmployees]);

  const handleNext = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      createMutation.mutate({
        period,
        startDate,
        endDate,
        payDate,
        employeeIds: Array.from(selectedEmployees),
      });
    }
  };

  const handleBack = () => {
    if (currentStep > 1 && currentStep <= 2) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/payroll">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Run Payroll</h1>
          <p className="text-muted-foreground">
            Process payroll for your employees step by step
          </p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {STEPS.map((step, i) => (
            <div key={step.id} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors ${
                    currentStep > step.id
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : currentStep === step.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {currentStep > step.id ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    step.icon
                  )}
                </div>
                <span
                  className={`mt-1.5 text-xs font-medium ${
                    currentStep >= step.id
                      ? "text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`mx-2 hidden h-0.5 w-12 sm:block md:w-20 lg:w-28 ${
                    currentStep > step.id ? "bg-emerald-500" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Select Period */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Payroll Period</CardTitle>
            <CardDescription>
              Choose the month, year, and pay date for this payroll run
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Month</Label>
                <Select
                  value={selectedMonth.toString()}
                  onValueChange={(v) => setSelectedMonth(parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((month, i) => (
                      <SelectItem key={i} value={i.toString()}>
                        {month}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Year</Label>
                <Select
                  value={selectedYear.toString()}
                  onValueChange={(v) => setSelectedYear(parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1].map(
                      (year) => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="payDate">Pay Date</Label>
                <Input
                  id="payDate"
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <h4 className="mb-2 font-medium">Period Summary</h4>
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Period: </span>
                  <span className="font-medium">
                    {MONTHS[selectedMonth]} {selectedYear}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Date Range: </span>
                  <span className="font-medium">
                    {formatDate(startDate)} - {formatDate(endDate)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Pay Date: </span>
                  <span className="font-medium">{formatDate(payDate)}</span>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter className="justify-end">
            <Button onClick={handleNext}>
              Next: Select Employees
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 2: Select Employees */}
      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Select Employees</CardTitle>
                <CardDescription>
                  Choose employees to include in this payroll run
                </CardDescription>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="text-sm">
                  <Users className="mr-1 h-4 w-4" />
                  {selectedEmployees.size} selected
                </Badge>
                <Badge variant="outline" className="text-sm">
                  <DollarSign className="mr-1 h-4 w-4" />
                  {formatCurrency(totalPreviewGross)} gross
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {employeesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : employees.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Users className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="text-lg font-semibold">No active employees</h3>
                <p className="text-sm text-muted-foreground">
                  There are no active employees to process payroll for.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[40px]">
                        <Checkbox
                          checked={selectedEmployees.size === employees.length}
                          onCheckedChange={toggleAll}
                        />
                      </TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Basic</TableHead>
                      <TableHead className="text-right">Allowances</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employees.map((emp) => {
                      const gross =
                        emp.basicSalary +
                        emp.housingAllowance +
                        emp.transportAllowance +
                        emp.medicalAllowance;
                      const allowances =
                        emp.housingAllowance +
                        emp.transportAllowance +
                        emp.medicalAllowance;
                      const isSelected = selectedEmployees.has(emp.id);

                      return (
                        <TableRow
                          key={emp.id}
                          className={`cursor-pointer ${
                            isSelected ? "bg-primary/5" : ""
                          }`}
                          onClick={() => toggleEmployee(emp.id)}
                        >
                          <TableCell>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleEmployee(emp.id)}
                            />
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">
                                {emp.firstName} {emp.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {emp.employeeId}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm">
                              {emp.department?.name ?? "--"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {emp.position?.title ?? "--"}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(emp.basicSalary)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(allowances)}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatCurrency(gross)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={handleBack}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <Button
              onClick={handleNext}
              disabled={
                selectedEmployees.size === 0 || createMutation.isPending
              }
            >
              {createMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              Process Payroll ({selectedEmployees.size} employees)
            </Button>
          </CardFooter>
          {createMutation.isError && (
            <div className="mx-6 mb-6 flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : "Failed to create payroll run"}
            </div>
          )}
        </Card>
      )}

      {/* Step 3: Processing */}
      {currentStep === 3 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
            </div>
            <h2 className="mb-2 text-xl font-bold">Processing Payroll</h2>
            <p className="mb-6 text-muted-foreground">
              Calculating salaries, deductions, and taxes for{" "}
              {selectedEmployees.size} employees...
            </p>
            <div className="w-full max-w-md space-y-2">
              <Progress value={processingProgress} className="h-3" />
              <p className="text-center text-sm text-muted-foreground">
                {Math.round(processingProgress)}% complete
              </p>
            </div>
            {processMutation.isError && (
              <div className="mt-6 flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {processMutation.error instanceof Error
                  ? processMutation.error.message
                  : "Processing failed. Please try again."}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 4: Review Results */}
      {currentStep === 4 && processedResult && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <CardTitle>Payroll Processed Successfully</CardTitle>
                <CardDescription>
                  Review the results before approving
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-lg border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Gross</p>
                <p className="text-xl font-bold text-primary">
                  {formatCurrency(processedResult.totalGross)}
                </p>
              </div>
              <div className="rounded-lg border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Tax</p>
                <p className="text-xl font-bold text-amber-600">
                  {formatCurrency(processedResult.totalTax)}
                </p>
              </div>
              <div className="rounded-lg border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Pension</p>
                <p className="text-xl font-bold text-blue-600">
                  {formatCurrency(processedResult.totalPension)}
                </p>
              </div>
              <div className="rounded-lg border p-4 text-center">
                <p className="text-sm text-muted-foreground">Total Net</p>
                <p className="text-xl font-bold text-emerald-600">
                  {formatCurrency(processedResult.totalNet)}
                </p>
              </div>
            </div>

            {/* Results Table */}
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead className="text-right">Basic</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">PAYE</TableHead>
                    <TableHead className="text-right">Pension</TableHead>
                    <TableHead className="text-right">Deductions</TableHead>
                    <TableHead className="text-right">Net Pay</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {processedResult.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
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
                        {formatCurrency(item.grossPay)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.paye)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.pension)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.totalDeductions)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-600">
                        {formatCurrency(item.netPay)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" asChild>
              <Link href="/payroll">Cancel</Link>
            </Button>
            <Button
              onClick={() => setCurrentStep(5)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <FileCheck className="mr-2 h-4 w-4" />
              Proceed to Approve
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 5: Approve & Disburse */}
      {currentStep === 5 && processedResult && (
        <Card>
          <CardHeader>
            <CardTitle>Approve & Disburse</CardTitle>
            <CardDescription>
              Finalize the payroll run for {MONTHS[selectedMonth]}{" "}
              {selectedYear}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/30 p-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Employees</p>
                  <p className="text-2xl font-bold">
                    {processedResult.employeeCount}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Total Gross</p>
                  <p className="text-2xl font-bold">
                    {formatCurrency(processedResult.totalGross)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">
                    Total Deductions
                  </p>
                  <p className="text-2xl font-bold text-red-600">
                    {formatCurrency(
                      processedResult.totalTax +
                        processedResult.totalPension +
                        processedResult.totalNhf +
                        processedResult.totalNhis
                    )}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Total Net</p>
                  <p className="text-2xl font-bold text-emerald-600">
                    {formatCurrency(processedResult.totalNet)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="border-2 border-dashed">
                <CardContent className="flex flex-col items-center justify-center p-6">
                  <FileCheck className="mb-3 h-10 w-10 text-blue-600" />
                  <h3 className="mb-1 font-semibold">Approve Payroll</h3>
                  <p className="mb-4 text-center text-sm text-muted-foreground">
                    Approve the payroll calculations. This confirms the amounts
                    are correct.
                  </p>
                  <Button
                    className="w-full"
                    onClick={() =>
                      payrollRunId && approveMutation.mutate(payrollRunId)
                    }
                    disabled={approveMutation.isPending || approveMutation.isSuccess}
                  >
                    {approveMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : approveMutation.isSuccess ? (
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                    ) : (
                      <FileCheck className="mr-2 h-4 w-4" />
                    )}
                    {approveMutation.isSuccess ? "Approved" : "Approve"}
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-2 border-dashed">
                <CardContent className="flex flex-col items-center justify-center p-6">
                  <Send className="mb-3 h-10 w-10 text-emerald-600" />
                  <h3 className="mb-1 font-semibold">Disburse Payments</h3>
                  <p className="mb-4 text-center text-sm text-muted-foreground">
                    Initiate bank transfers to employee accounts. This action
                    cannot be undone.
                  </p>
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    onClick={() =>
                      payrollRunId && disburseMutation.mutate(payrollRunId)
                    }
                    disabled={
                      !approveMutation.isSuccess ||
                      disburseMutation.isPending ||
                      disburseMutation.isSuccess
                    }
                  >
                    {disburseMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : disburseMutation.isSuccess ? (
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    {disburseMutation.isSuccess ? "Disbursed" : "Disburse"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {(approveMutation.isError || disburseMutation.isError) && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {approveMutation.error?.message ||
                  disburseMutation.error?.message ||
                  "An error occurred"}
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(4)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Review
            </Button>
            <Button variant="outline" asChild>
              <Link href={payrollRunId ? `/payroll/${payrollRunId}` : "/payroll"}>
                View Payroll Details
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
