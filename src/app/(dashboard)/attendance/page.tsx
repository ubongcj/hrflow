"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { Attendance, AttendanceStatus, Employee } from "@prisma/client";
import {
  Clock,
  LogIn,
  LogOut,
  Timer,
  AlertTriangle,
  CalendarDays,
  Users,
  Loader2,
  CheckCircle2,
  Search,
  TrendingUp,
} from "lucide-react";

type AttendanceWithEmployee = Attendance & {
  employee?: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
};

interface ClockStatus {
  isClockedIn: boolean;
  clockInTime: string | null;
  todayRecord: Attendance | null;
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "success" | "warning" | "outline" }
> = {
  PRESENT: { label: "Present", variant: "success" },
  ABSENT: { label: "Absent", variant: "destructive" },
  LATE: { label: "Late", variant: "warning" },
  HALF_DAY: { label: "Half Day", variant: "secondary" },
  ON_LEAVE: { label: "On Leave", variant: "default" },
  HOLIDAY: { label: "Holiday", variant: "outline" },
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

async function fetchClockStatus(): Promise<ClockStatus> {
  const res = await fetch("/api/attendance/status");
  if (!res.ok) throw new Error("Failed to fetch clock status");
  return res.json();
}

async function fetchMonthlyAttendance(
  year: number,
  month: number
): Promise<AttendanceWithEmployee[]> {
  const res = await fetch(`/api/attendance?year=${year}&month=${month}`);
  if (!res.ok) throw new Error("Failed to fetch attendance");
  return res.json();
}

async function fetchTeamAttendance(
  date: string
): Promise<AttendanceWithEmployee[]> {
  const res = await fetch(`/api/attendance/team?date=${date}`);
  if (!res.ok) throw new Error("Failed to fetch team attendance");
  return res.json();
}

function formatTime(date: Date | string | null): string {
  if (!date) return "--:--";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatHours(hours: number | null): string {
  if (hours === null || hours === undefined) return "--";
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m}m`;
}

export default function AttendancePage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const isManager =
    session?.user?.role === "HR_ADMIN" ||
    session?.user?.role === "SUPER_ADMIN" ||
    session?.user?.role === "DEPARTMENT_MANAGER";

  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [teamDate, setTeamDate] = useState(
    today.toISOString().split("T")[0]
  );
  const [searchQuery, setSearchQuery] = useState("");

  const { data: clockStatus, isLoading: statusLoading } = useQuery({
    queryKey: ["clock-status"],
    queryFn: fetchClockStatus,
    refetchInterval: 60000,
  });

  const { data: monthlyRecords = [], isLoading: recordsLoading } = useQuery({
    queryKey: ["monthly-attendance", selectedYear, selectedMonth],
    queryFn: () => fetchMonthlyAttendance(selectedYear, selectedMonth + 1),
  });

  const { data: teamRecords = [], isLoading: teamLoading } = useQuery({
    queryKey: ["team-attendance", teamDate],
    queryFn: () => fetchTeamAttendance(teamDate),
    enabled: isManager,
  });

  const clockInMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/attendance/clock-in", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to clock in");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clock-status"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-attendance"] });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/attendance/clock-out", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to clock out");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clock-status"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-attendance"] });
    },
  });

  const monthlySummary = useMemo(() => {
    const present = monthlyRecords.filter(
      (r) => r.status === "PRESENT" || r.status === "LATE"
    ).length;
    const absent = monthlyRecords.filter((r) => r.status === "ABSENT").length;
    const late = monthlyRecords.filter((r) => r.status === "LATE").length;
    const totalHours = monthlyRecords.reduce(
      (sum, r) => sum + (r.hoursWorked || 0),
      0
    );
    const totalOvertime = monthlyRecords.reduce(
      (sum, r) => sum + (r.overtime || 0),
      0
    );
    const onLeave = monthlyRecords.filter(
      (r) => r.status === "ON_LEAVE"
    ).length;

    return { present, absent, late, totalHours, totalOvertime, onLeave };
  }, [monthlyRecords]);

  const filteredTeamRecords = teamRecords.filter((record) => {
    if (!searchQuery || !record.employee) return true;
    const q = searchQuery.toLowerCase();
    const name = `${record.employee.firstName} ${record.employee.lastName}`.toLowerCase();
    return (
      name.includes(q) || record.employee.employeeId.toLowerCase().includes(q)
    );
  });

  const isClockedIn = clockStatus?.isClockedIn ?? false;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
        <p className="text-muted-foreground">
          Track your work hours and attendance records
        </p>
      </div>

      {/* Clock In/Out Section */}
      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-2">
          {/* Clock Action */}
          <CardContent className="flex flex-col items-center justify-center gap-4 p-8">
            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground">
                {today.toLocaleDateString("en-NG", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight">
                {today.toLocaleTimeString("en-NG", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </p>
            </div>

            {statusLoading ? (
              <Skeleton className="h-16 w-48 rounded-xl" />
            ) : (
              <div className="flex flex-col items-center gap-3">
                {isClockedIn ? (
                  <>
                    <div className="flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      Clocked in at{" "}
                      {clockStatus?.clockInTime
                        ? formatTime(clockStatus.clockInTime)
                        : "--:--"}
                    </div>
                    <Button
                      size="lg"
                      variant="destructive"
                      className="h-16 w-48 rounded-xl text-lg font-bold shadow-lg transition-transform hover:scale-105"
                      onClick={() => clockOutMutation.mutate()}
                      disabled={clockOutMutation.isPending}
                    >
                      {clockOutMutation.isPending ? (
                        <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                      ) : (
                        <LogOut className="mr-2 h-6 w-6" />
                      )}
                      Clock Out
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-1.5 text-sm font-medium text-muted-foreground">
                      <div className="h-2 w-2 rounded-full bg-muted-foreground" />
                      Not clocked in
                    </div>
                    <Button
                      size="lg"
                      className="h-16 w-48 rounded-xl text-lg font-bold shadow-lg transition-transform hover:scale-105"
                      onClick={() => clockInMutation.mutate()}
                      disabled={clockInMutation.isPending}
                    >
                      {clockInMutation.isPending ? (
                        <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                      ) : (
                        <LogIn className="mr-2 h-6 w-6" />
                      )}
                      Clock In
                    </Button>
                  </>
                )}

                {(clockInMutation.isError || clockOutMutation.isError) && (
                  <p className="text-sm text-destructive">
                    {clockInMutation.error?.message ||
                      clockOutMutation.error?.message ||
                      "An error occurred"}
                  </p>
                )}
              </div>
            )}
          </CardContent>

          {/* Today's Summary */}
          <CardContent className="border-t bg-muted/30 p-8 md:border-l md:border-t-0">
            <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Today&apos;s Summary
            </h3>
            {statusLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            ) : clockStatus?.todayRecord ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <Badge
                    variant={
                      STATUS_CONFIG[clockStatus.todayRecord.status]?.variant ??
                      "default"
                    }
                  >
                    {STATUS_CONFIG[clockStatus.todayRecord.status]?.label ??
                      clockStatus.todayRecord.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Clock In
                  </span>
                  <span className="font-medium">
                    {formatTime(clockStatus.todayRecord.clockIn)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Clock Out
                  </span>
                  <span className="font-medium">
                    {formatTime(clockStatus.todayRecord.clockOut)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Hours Worked
                  </span>
                  <span className="font-bold text-primary">
                    {formatHours(clockStatus.todayRecord.hoursWorked)}
                  </span>
                </div>
                {(clockStatus.todayRecord.overtime ?? 0) > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">
                      Overtime
                    </span>
                    <span className="font-medium text-amber-600">
                      {formatHours(clockStatus.todayRecord.overtime)}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Clock className="mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  No attendance record for today yet.
                </p>
                <p className="text-xs text-muted-foreground">
                  Clock in to start tracking.
                </p>
              </div>
            )}
          </CardContent>
        </div>
      </Card>

      {/* Monthly KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-6">
        <KpiCard
          label="Days Present"
          value={monthlySummary.present}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
          loading={recordsLoading}
        />
        <KpiCard
          label="Days Absent"
          value={monthlySummary.absent}
          icon={AlertTriangle}
          iconColor="text-red-600"
          iconBg="bg-red-100"
          loading={recordsLoading}
        />
        <KpiCard
          label="Late Arrivals"
          value={monthlySummary.late}
          icon={Clock}
          iconColor="text-amber-600"
          iconBg="bg-amber-100"
          loading={recordsLoading}
        />
        <KpiCard
          label="Total Hours"
          value={formatHours(monthlySummary.totalHours)}
          icon={Timer}
          iconColor="text-blue-600"
          iconBg="bg-blue-100"
          loading={recordsLoading}
        />
        <KpiCard
          label="Overtime"
          value={formatHours(monthlySummary.totalOvertime)}
          icon={TrendingUp}
          iconColor="text-purple-600"
          iconBg="bg-purple-100"
          loading={recordsLoading}
        />
        <KpiCard
          label="On Leave"
          value={monthlySummary.onLeave}
          icon={CalendarDays}
          iconColor="text-teal-600"
          iconBg="bg-teal-100"
          loading={recordsLoading}
        />
      </div>

      {/* Timesheet and Team Views */}
      <Tabs defaultValue="timesheet" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timesheet">Monthly Timesheet</TabsTrigger>
          {isManager && (
            <TabsTrigger value="team">
              <Users className="mr-1.5 h-4 w-4" />
              Team Attendance
            </TabsTrigger>
          )}
        </TabsList>

        {/* Monthly Timesheet */}
        <TabsContent value="timesheet" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">Monthly Timesheet</CardTitle>
                  <CardDescription>
                    Your attendance records for the selected month
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Select
                    value={selectedMonth.toString()}
                    onValueChange={(v) => setSelectedMonth(parseInt(v))}
                  >
                    <SelectTrigger className="w-[140px]">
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
                  <Select
                    value={selectedYear.toString()}
                    onValueChange={(v) => setSelectedYear(parseInt(v))}
                  >
                    <SelectTrigger className="w-[100px]">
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
              </div>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : monthlyRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <CalendarDays className="mb-4 h-12 w-12 text-muted-foreground" />
                  <h3 className="text-lg font-semibold">No records found</h3>
                  <p className="text-sm text-muted-foreground">
                    No attendance records for {MONTHS[selectedMonth]}{" "}
                    {selectedYear}.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Clock In</TableHead>
                        <TableHead>Clock Out</TableHead>
                        <TableHead>Hours Worked</TableHead>
                        <TableHead>Overtime</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {monthlyRecords.map((record) => {
                        const config = STATUS_CONFIG[record.status];
                        return (
                          <TableRow key={record.id}>
                            <TableCell className="font-medium">
                              {formatDate(record.date, {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })}
                            </TableCell>
                            <TableCell>{formatTime(record.clockIn)}</TableCell>
                            <TableCell>{formatTime(record.clockOut)}</TableCell>
                            <TableCell className="font-medium">
                              {formatHours(record.hoursWorked)}
                            </TableCell>
                            <TableCell>
                              {(record.overtime ?? 0) > 0 ? (
                                <span className="font-medium text-amber-600">
                                  {formatHours(record.overtime)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">--</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant={config.variant}>
                                {config.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-muted-foreground">
                              {record.notes || "--"}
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

          {/* Overtime Summary */}
          {monthlySummary.totalOvertime > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Overtime Summary</CardTitle>
                <CardDescription>
                  Overtime hours for {MONTHS[selectedMonth]} {selectedYear}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Total Overtime
                    </p>
                    <p className="text-2xl font-bold text-amber-600">
                      {formatHours(monthlySummary.totalOvertime)}
                    </p>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Overtime Days
                    </p>
                    <p className="text-2xl font-bold">
                      {monthlyRecords.filter((r) => (r.overtime ?? 0) > 0).length}
                    </p>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Avg. Per Day
                    </p>
                    <p className="text-2xl font-bold">
                      {formatHours(
                        monthlySummary.totalOvertime /
                          Math.max(
                            1,
                            monthlyRecords.filter((r) => (r.overtime ?? 0) > 0)
                              .length
                          )
                      )}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Team Attendance (Manager only) */}
        {isManager && (
          <TabsContent value="team" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-lg">Team Attendance</CardTitle>
                    <CardDescription>
                      View your team&apos;s attendance for a specific date
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1 sm:flex-none">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search employee..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 sm:w-[200px]"
                      />
                    </div>
                    <Input
                      type="date"
                      value={teamDate}
                      onChange={(e) => setTeamDate(e.target.value)}
                      className="w-[160px]"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {teamLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : filteredTeamRecords.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Users className="mb-4 h-12 w-12 text-muted-foreground" />
                    <h3 className="text-lg font-semibold">No records found</h3>
                    <p className="text-sm text-muted-foreground">
                      No attendance records for this date.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead>Clock In</TableHead>
                          <TableHead>Clock Out</TableHead>
                          <TableHead>Hours</TableHead>
                          <TableHead>Overtime</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredTeamRecords.map((record) => {
                          const config = STATUS_CONFIG[record.status];
                          return (
                            <TableRow key={record.id}>
                              <TableCell>
                                <div>
                                  <p className="font-medium">
                                    {record.employee?.firstName}{" "}
                                    {record.employee?.lastName}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {record.employee?.employeeId}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                {formatTime(record.clockIn)}
                              </TableCell>
                              <TableCell>
                                {formatTime(record.clockOut)}
                              </TableCell>
                              <TableCell className="font-medium">
                                {formatHours(record.hoursWorked)}
                              </TableCell>
                              <TableCell>
                                {(record.overtime ?? 0) > 0 ? (
                                  <span className="font-medium text-amber-600">
                                    {formatHours(record.overtime)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">
                                    --
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge variant={config.variant}>
                                  {config.label}
                                </Badge>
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
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
