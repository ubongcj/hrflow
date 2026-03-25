"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Users,
  Briefcase,
  CalendarDays,
  DollarSign,
  TrendingDown,
  Plus,
  Play,
  CheckCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { formatCurrency } from "@/lib/utils";

// ---- types ----

interface DashboardKpis {
  totalEmployees: number;
  totalEmployeesChange: number;
  openRequisitions: number;
  openRequisitionsChange: number;
  pendingLeaves: number;
  pendingLeavesChange: number;
  payrollTotal: number;
  payrollTotalChange: number;
  turnoverRate: number;
  turnoverRateChange: number;
}

interface DeptDistribution {
  department: string;
  count: number;
}

interface GenderDistribution {
  gender: string;
  count: number;
}

interface RecruitmentFunnel {
  stage: string;
  count: number;
}

interface PayrollTrend {
  month: string;
  total: number;
}

interface LeaveUtilization {
  type: string;
  used: number;
  total: number;
}

// ---- colour palettes ----

const DEPT_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
];

const GENDER_COLORS = ["#3b82f6", "#ec4899", "#a855f7", "#6b7280"];

const LEAVE_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
];

// ---- fetch helpers ----

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}`);
  const json = await res.json();
  return json.data ?? json;
}

// ---- skeleton helpers ----

function ChartSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div
      className="flex items-center justify-center animate-pulse rounded-lg bg-muted/50"
      style={{ height }}
    >
      <p className="text-sm text-muted-foreground">Loading chart...</p>
    </div>
  );
}

// ---- page ----

export default function DashboardPage() {
  // KPI data
  const { data: kpis, isLoading: kpisLoading } = useQuery<DashboardKpis>({
    queryKey: ["dashboard-kpis"],
    queryFn: () => fetchJson("/api/reports?type=dashboard-kpis"),
  });

  // Department distribution
  const { data: deptData, isLoading: deptLoading } = useQuery<
    DeptDistribution[]
  >({
    queryKey: ["dept-distribution"],
    queryFn: () => fetchJson("/api/reports?type=headcount&groupBy=department"),
  });

  // Gender distribution
  const { data: genderData, isLoading: genderLoading } = useQuery<
    GenderDistribution[]
  >({
    queryKey: ["gender-distribution"],
    queryFn: () => fetchJson("/api/reports?type=headcount&groupBy=gender"),
  });

  // Recruitment funnel
  const { data: funnelData, isLoading: funnelLoading } = useQuery<
    RecruitmentFunnel[]
  >({
    queryKey: ["recruitment-funnel"],
    queryFn: () => fetchJson("/api/reports?type=recruitment-funnel"),
  });

  // Payroll trend
  const { data: payrollTrend, isLoading: payrollLoading } = useQuery<
    PayrollTrend[]
  >({
    queryKey: ["payroll-trend"],
    queryFn: () => fetchJson("/api/reports?type=payroll-trend&months=6"),
  });

  // Leave utilization
  const { data: leaveData, isLoading: leaveLoading } = useQuery<
    LeaveUtilization[]
  >({
    queryKey: ["leave-utilization"],
    queryFn: () => fetchJson("/api/reports?type=leave-utilization"),
  });

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back. Here is an overview of your organisation.
        </p>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Total Employees"
          value={kpis?.totalEmployees ?? 0}
          change={kpis?.totalEmployeesChange}
          icon={Users}
          iconColor="text-blue-600"
          iconBg="bg-blue-500/10"
          loading={kpisLoading}
        />
        <KpiCard
          label="Open Requisitions"
          value={kpis?.openRequisitions ?? 0}
          change={kpis?.openRequisitionsChange}
          icon={Briefcase}
          iconColor="text-violet-600"
          iconBg="bg-violet-500/10"
          loading={kpisLoading}
        />
        <KpiCard
          label="Pending Leaves"
          value={kpis?.pendingLeaves ?? 0}
          change={kpis?.pendingLeavesChange}
          icon={CalendarDays}
          iconColor="text-amber-600"
          iconBg="bg-amber-500/10"
          loading={kpisLoading}
        />
        <KpiCard
          label="Payroll This Month"
          value={kpis ? formatCurrency(kpis.payrollTotal) : formatCurrency(0)}
          change={kpis?.payrollTotalChange}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-500/10"
          loading={kpisLoading}
        />
        <KpiCard
          label="Turnover Rate"
          value={kpis ? `${kpis.turnoverRate.toFixed(1)}%` : "0%"}
          change={kpis?.turnoverRateChange}
          changeLabel="vs last quarter"
          icon={TrendingDown}
          iconColor="text-red-600"
          iconBg="bg-red-500/10"
          loading={kpisLoading}
        />
      </div>

      {/* Charts section - row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Department Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Employees by Department
            </CardTitle>
          </CardHeader>
          <CardContent>
            {deptLoading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={deptData ?? []}
                  margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="department"
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--card-foreground))",
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(deptData ?? []).map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={DEPT_COLORS[idx % DEPT_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Gender Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Gender Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {genderLoading ? (
              <ChartSkeleton />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={genderData ?? []}
                    dataKey="count"
                    nameKey="gender"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ gender, percent }: any) =>
                      `${gender} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                  >
                    {(genderData ?? []).map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={GENDER_COLORS[idx % GENDER_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--card-foreground))",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts section - row 2 */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recruitment Funnel */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Recruitment Funnel
            </CardTitle>
          </CardHeader>
          <CardContent>
            {funnelLoading ? (
              <ChartSkeleton height={280} />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={funnelData ?? []}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    dataKey="stage"
                    type="category"
                    tick={{ fontSize: 12 }}
                    width={90}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--card-foreground))",
                    }}
                  />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Payroll Trend */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Payroll Trend (Last 6 Months)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payrollLoading ? (
              <ChartSkeleton height={280} />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart
                  data={payrollTrend ?? []}
                  margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v: number) =>
                      `${(v / 1_000_000).toFixed(1)}M`
                    }
                  />
                  <Tooltip
                    formatter={((value: number) => formatCurrency(value)) as any}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--card-foreground))",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Leave Utilization (Donut) */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Leave Utilization
            </CardTitle>
          </CardHeader>
          <CardContent>
            {leaveLoading ? (
              <ChartSkeleton height={280} />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={leaveData ?? []}
                    dataKey="used"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    label={({ type, used }: any) => `${type}: ${used}`}
                  >
                    {(leaveData ?? []).map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={LEAVE_COLORS[idx % LEAVE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--card-foreground))",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Button asChild className="w-full justify-start gap-2">
              <Link href="/recruitment/new">
                <Plus className="h-4 w-4" />
                Post New Job
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <Link href="/payroll/run">
                <Play className="h-4 w-4" />
                Run Payroll
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <Link href="/leave?status=PENDING">
                <CheckCircle className="h-4 w-4" />
                Approve Leave
              </Link>
            </Button>
          </CardContent>
        </Card>

        {/* Recent Activity - spans 2 columns */}
        <div className="lg:col-span-2">
          <RecentActivity />
        </div>
      </div>
    </div>
  );
}
