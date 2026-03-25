"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BarChart3,
  Users,
  Banknote,
  CalendarDays,
  UserSearch,
  TrendingDown,
  TrendingUp,
  Clock,
  GraduationCap,
  Star,
  DollarSign,
  FileText,
  Search,
  Filter,
  Wrench,
  Save,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { ReportViewer } from "@/components/reports/report-viewer";
import type { Department, SavedReport } from "@prisma/client";

interface ReportCard {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: LucideIcon;
  color: string;
}

const REPORT_CATEGORIES = [
  { key: "all", label: "All Reports" },
  { key: "headcount", label: "Headcount" },
  { key: "payroll", label: "Payroll" },
  { key: "leave", label: "Leave" },
  { key: "recruitment", label: "Recruitment" },
  { key: "turnover", label: "Turnover" },
  { key: "attendance", label: "Attendance" },
  { key: "training", label: "Training & Performance" },
  { key: "compensation", label: "Compensation" },
];

const REPORTS: ReportCard[] = [
  {
    id: "headcount",
    title: "Headcount Report",
    description: "Total employee count with breakdown by employment status and type",
    category: "headcount",
    icon: Users,
    color: "text-blue-600 bg-blue-50 dark:bg-blue-950",
  },
  {
    id: "department-distribution",
    title: "Department Distribution",
    description: "Employee distribution across departments",
    category: "headcount",
    icon: BarChart3,
    color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950",
  },
  {
    id: "gender-distribution",
    title: "Gender Distribution",
    description: "Workforce gender diversity breakdown",
    category: "headcount",
    icon: Users,
    color: "text-pink-600 bg-pink-50 dark:bg-pink-950",
  },
  {
    id: "payroll-summary",
    title: "Payroll Summary",
    description: "Monthly payroll totals including gross, deductions, and net pay",
    category: "payroll",
    icon: Banknote,
    color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950",
  },
  {
    id: "payroll-by-department",
    title: "Payroll by Department",
    description: "Payroll cost breakdown by department",
    category: "payroll",
    icon: Banknote,
    color: "text-green-600 bg-green-50 dark:bg-green-950",
  },
  {
    id: "tax-remittance-paye",
    title: "Tax Remittance (PAYE)",
    description: "PAYE tax deductions and remittance report",
    category: "payroll",
    icon: DollarSign,
    color: "text-red-600 bg-red-50 dark:bg-red-950",
  },
  {
    id: "tax-remittance-pension",
    title: "Pension Remittance",
    description: "Employee and employer pension contribution report",
    category: "payroll",
    icon: DollarSign,
    color: "text-orange-600 bg-orange-50 dark:bg-orange-950",
  },
  {
    id: "tax-remittance-nhf",
    title: "NHF Remittance",
    description: "National Housing Fund contribution report",
    category: "payroll",
    icon: DollarSign,
    color: "text-amber-600 bg-amber-50 dark:bg-amber-950",
  },
  {
    id: "leave-utilization",
    title: "Leave Utilization",
    description: "Leave usage rates by type and department",
    category: "leave",
    icon: CalendarDays,
    color: "text-violet-600 bg-violet-50 dark:bg-violet-950",
  },
  {
    id: "leave-balance-summary",
    title: "Leave Balance Summary",
    description: "Current leave balances for all employees",
    category: "leave",
    icon: CalendarDays,
    color: "text-purple-600 bg-purple-50 dark:bg-purple-950",
  },
  {
    id: "recruitment-pipeline",
    title: "Recruitment Pipeline",
    description: "Application stages breakdown for active job postings",
    category: "recruitment",
    icon: UserSearch,
    color: "text-cyan-600 bg-cyan-50 dark:bg-cyan-950",
  },
  {
    id: "time-to-hire",
    title: "Time to Hire",
    description: "Average days from posting to hire by department and role",
    category: "recruitment",
    icon: Clock,
    color: "text-teal-600 bg-teal-50 dark:bg-teal-950",
  },
  {
    id: "source-of-hire",
    title: "Source of Hire",
    description: "Candidate sources and their conversion rates",
    category: "recruitment",
    icon: UserSearch,
    color: "text-sky-600 bg-sky-50 dark:bg-sky-950",
  },
  {
    id: "turnover-rate",
    title: "Turnover Rate",
    description: "Employee turnover rates by period and department",
    category: "turnover",
    icon: TrendingDown,
    color: "text-rose-600 bg-rose-50 dark:bg-rose-950",
  },
  {
    id: "new-hires",
    title: "New Hires Report",
    description: "Recently joined employees with onboarding status",
    category: "turnover",
    icon: TrendingUp,
    color: "text-lime-600 bg-lime-50 dark:bg-lime-950",
  },
  {
    id: "terminations",
    title: "Terminations Report",
    description: "Employee terminations with reasons and trends",
    category: "turnover",
    icon: TrendingDown,
    color: "text-red-600 bg-red-50 dark:bg-red-950",
  },
  {
    id: "attendance-summary",
    title: "Attendance Summary",
    description: "Attendance patterns, punctuality, and absenteeism rates",
    category: "attendance",
    icon: Clock,
    color: "text-blue-600 bg-blue-50 dark:bg-blue-950",
  },
  {
    id: "overtime-report",
    title: "Overtime Report",
    description: "Overtime hours and costs by employee and department",
    category: "attendance",
    icon: Clock,
    color: "text-orange-600 bg-orange-50 dark:bg-orange-950",
  },
  {
    id: "training-completion",
    title: "Training Completion",
    description: "Training program completion rates and scores",
    category: "training",
    icon: GraduationCap,
    color: "text-violet-600 bg-violet-50 dark:bg-violet-950",
  },
  {
    id: "performance-rating-distribution",
    title: "Performance Rating Distribution",
    description: "Distribution of performance review ratings across the organization",
    category: "training",
    icon: Star,
    color: "text-amber-600 bg-amber-50 dark:bg-amber-950",
  },
  {
    id: "salary-band-analysis",
    title: "Salary Band Analysis",
    description: "Salary distribution within grade levels and positions",
    category: "compensation",
    icon: DollarSign,
    color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950",
  },
  {
    id: "compensation-report",
    title: "Compensation Report",
    description: "Comprehensive compensation including salary, allowances, and benefits",
    category: "compensation",
    icon: Banknote,
    color: "text-green-600 bg-green-50 dark:bg-green-950",
  },
];

const CUSTOM_REPORT_COLUMNS = [
  { key: "employeeId", label: "Employee ID" },
  { key: "firstName", label: "First Name" },
  { key: "lastName", label: "Last Name" },
  { key: "department", label: "Department" },
  { key: "position", label: "Position" },
  { key: "employmentStatus", label: "Employment Status" },
  { key: "employmentType", label: "Employment Type" },
  { key: "hireDate", label: "Hire Date" },
  { key: "basicSalary", label: "Basic Salary" },
  { key: "grossPay", label: "Gross Pay" },
  { key: "netPay", label: "Net Pay" },
  { key: "leaveBalance", label: "Leave Balance" },
  { key: "gender", label: "Gender" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "manager", label: "Manager" },
];

async function fetchDepartments(): Promise<Pick<Department, "id" | "name">[]> {
  const res = await fetch("/api/departments?fields=id,name");
  if (!res.ok) return [];
  const data = await res.json();
  return data.departments ?? data;
}

async function saveCustomReport(data: {
  name: string;
  columns: string[];
  filters: Record<string, string>;
}): Promise<SavedReport> {
  const res = await fetch("/api/reports/saved", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save report");
  return res.json();
}

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<ReportCard | null>(null);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customColumns, setCustomColumns] = useState<string[]>([
    "employeeId",
    "firstName",
    "lastName",
    "department",
  ]);

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-list"],
    queryFn: fetchDepartments,
  });

  const saveMutation = useMutation({
    mutationFn: saveCustomReport,
    onSuccess: () => {
      setCustomDialogOpen(false);
      setCustomName("");
    },
  });

  const filtered = REPORTS.filter((r) => {
    if (category !== "all" && r.category !== category) return false;
    if (search) {
      const term = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(term) ||
        r.description.toLowerCase().includes(term)
      );
    }
    return true;
  });

  function toggleCustomColumn(key: string) {
    setCustomColumns((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  }

  if (selectedReport) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedReport(null)}
          >
            &larr; Back to Reports
          </Button>
        </div>
        <ReportViewer
          reportType={selectedReport.id}
          title={selectedReport.title}
          filters={{
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            department: department !== "ALL" ? department : undefined,
          }}
          onClose={() => setSelectedReport(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Generate insights from your HR data with pre-built and custom reports
          </p>
        </div>
        <Button variant="outline" onClick={() => setCustomDialogOpen(true)}>
          <Wrench className="mr-2 h-4 w-4" />
          Custom Report
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search reports..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-[150px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Date</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-[150px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Department</Label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Category Tabs */}
      <Tabs value={category} onValueChange={setCategory}>
        <TabsList className="flex-wrap h-auto gap-1 bg-transparent p-0">
          {REPORT_CATEGORIES.map((cat) => (
            <TabsTrigger
              key={cat.key}
              value={cat.key}
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full px-4 py-1.5 text-xs"
            >
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={category} className="mt-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No reports found matching your criteria.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((report) => {
                const Icon = report.icon;
                return (
                  <Card
                    key={report.id}
                    className="cursor-pointer transition-all hover:shadow-md hover:border-primary/30 group"
                    onClick={() => setSelectedReport(report)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`rounded-lg p-2 ${report.color}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <CardTitle className="text-sm group-hover:text-primary transition-colors">
                          {report.title}
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="text-xs leading-relaxed">
                        {report.description}
                      </CardDescription>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Custom Report Builder Dialog */}
      <Dialog open={customDialogOpen} onOpenChange={setCustomDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Custom Report Builder</DialogTitle>
            <DialogDescription>
              Select the columns and filters for your custom report.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="reportName">Report Name</Label>
              <Input
                id="reportName"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Q1 Employee Summary"
              />
            </div>

            <div className="space-y-2">
              <Label>Select Columns</Label>
              <ScrollArea className="h-48 rounded-md border p-3">
                <div className="space-y-2">
                  {CUSTOM_REPORT_COLUMNS.map((col) => (
                    <label
                      key={col.key}
                      className="flex items-center gap-3 cursor-pointer rounded px-2 py-1 hover:bg-muted"
                    >
                      <Checkbox
                        checked={customColumns.includes(col.key)}
                        onCheckedChange={() => toggleCustomColumn(col.key)}
                      />
                      <span className="text-sm">{col.label}</span>
                    </label>
                  ))}
                </div>
              </ScrollArea>
              <p className="text-xs text-muted-foreground">
                {customColumns.length} columns selected
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date Range Start</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Date Range End</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Department</Label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedReport({
                  id: "custom",
                  title: customName || "Custom Report",
                  description: "",
                  category: "custom",
                  icon: FileText,
                  color: "",
                });
                setCustomDialogOpen(false);
              }}
              disabled={customColumns.length === 0}
            >
              Preview
            </Button>
            <Button
              onClick={() =>
                saveMutation.mutate({
                  name: customName,
                  columns: customColumns,
                  filters: {
                    startDate,
                    endDate,
                    department: department !== "ALL" ? department : "",
                  },
                })
              }
              disabled={saveMutation.isPending || !customName || customColumns.length === 0}
            >
              {saveMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              <Save className="mr-2 h-4 w-4" />
              Save Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
