"use client";

import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDate } from "@/lib/utils";
import type { LeaveRequest, LeaveType, Employee } from "@prisma/client";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";

type LeaveRequestWithEmployee = LeaveRequest & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
};

interface LeaveTypeConfig {
  label: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface LeaveCalendarProps {
  leaveRequests: LeaveRequestWithEmployee[];
  leaveTypeConfig: Record<LeaveType, LeaveTypeConfig>;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function LeaveCalendar({
  leaveRequests,
  leaveTypeConfig,
}: LeaveCalendarProps) {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);

  const approvedRequests = useMemo(() => {
    return leaveRequests.filter(
      (r) =>
        r.status === "HR_APPROVED" ||
        r.status === "MANAGER_APPROVED" ||
        r.status === "PENDING"
    );
  }, [leaveRequests]);

  const dateLeaveMap = useMemo(() => {
    const map = new Map<string, LeaveRequestWithEmployee[]>();

    approvedRequests.forEach((request) => {
      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      const current = new Date(start);

      while (current <= end) {
        const day = current.getDay();
        if (day !== 0 && day !== 6) {
          const key = `${current.getFullYear()}-${String(
            current.getMonth() + 1
          ).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
          if (!map.has(key)) {
            map.set(key, []);
          }
          map.get(key)!.push(request);
        }
        current.setDate(current.getDate() + 1);
      }
    });

    return map;
  }, [approvedRequests]);

  const navigateMonth = (direction: -1 | 1) => {
    let newMonth = currentMonth + direction;
    let newYear = currentYear;
    if (newMonth < 0) {
      newMonth = 11;
      newYear--;
    } else if (newMonth > 11) {
      newMonth = 0;
      newYear++;
    }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
  };

  const goToToday = () => {
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
  };

  const handleDayClick = (day: number) => {
    const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(
      2,
      "0"
    )}-${String(day).padStart(2, "0")}`;
    const leaves = dateLeaveMap.get(dateKey);
    if (leaves && leaves.length > 0) {
      setSelectedDate(new Date(currentYear, currentMonth, day));
      setDialogOpen(true);
    }
  };

  const selectedDateKey = selectedDate
    ? `${selectedDate.getFullYear()}-${String(
        selectedDate.getMonth() + 1
      ).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
    : "";
  const selectedDateLeaves = selectedDateKey
    ? dateLeaveMap.get(selectedDateKey) || []
    : [];

  const calendarDays = [];
  for (let i = 0; i < firstDay; i++) {
    calendarDays.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  const isToday = (day: number) =>
    day === today.getDate() &&
    currentMonth === today.getMonth() &&
    currentYear === today.getFullYear();

  const isWeekend = (index: number) => index % 7 === 0 || index % 7 === 6;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Leave Calendar</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => navigateMonth(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={goToToday}>
                Today
              </Button>
              <h2 className="min-w-[160px] text-center text-base font-semibold">
                {MONTH_NAMES[currentMonth]} {currentYear}
              </h2>
              <Button
                variant="outline"
                size="icon"
                onClick={() => navigateMonth(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Legend */}
          <div className="mb-4 flex flex-wrap gap-3">
            {Object.entries(leaveTypeConfig).map(([type, config]) => (
              <div key={type} className="flex items-center gap-1.5 text-xs">
                <div className={`h-3 w-3 rounded-sm ${config.color}`} />
                <span className="text-muted-foreground">{config.label}</span>
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border">
            {/* Day Headers */}
            {DAY_NAMES.map((day) => (
              <div
                key={day}
                className="bg-muted px-2 py-2 text-center text-xs font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}

            {/* Calendar Cells */}
            {calendarDays.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="min-h-[80px] bg-muted/30 md:min-h-[100px]"
                  />
                );
              }

              const dateKey = `${currentYear}-${String(
                currentMonth + 1
              ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayLeaves = dateLeaveMap.get(dateKey) || [];
              const weekend = isWeekend(index);
              const todayClass = isToday(day);

              return (
                <div
                  key={day}
                  onClick={() => handleDayClick(day)}
                  className={`min-h-[80px] cursor-pointer bg-background p-1.5 transition-colors hover:bg-muted/50 md:min-h-[100px] md:p-2 ${
                    weekend ? "bg-muted/20" : ""
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        todayClass
                          ? "bg-primary text-primary-foreground"
                          : weekend
                            ? "text-muted-foreground"
                            : "text-foreground"
                      }`}
                    >
                      {day}
                    </span>
                    {dayLeaves.length > 0 && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {dayLeaves.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {dayLeaves.slice(0, 3).map((leave, i) => {
                      const config = leaveTypeConfig[leave.leaveType];
                      return (
                        <div
                          key={`${leave.id}-${i}`}
                          className={`truncate rounded px-1 py-0.5 text-[10px] font-medium text-white ${config.color}`}
                          title={`${leave.employee.firstName} ${leave.employee.lastName} - ${config.label}`}
                        >
                          <span className="hidden md:inline">
                            {leave.employee.firstName} {leave.employee.lastName[0]}.
                          </span>
                          <span className="md:hidden">
                            {leave.employee.firstName[0]}
                            {leave.employee.lastName[0]}
                          </span>
                        </div>
                      );
                    })}
                    {dayLeaves.length > 3 && (
                      <p className="text-[10px] text-muted-foreground">
                        +{dayLeaves.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Day Detail Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {selectedDate && formatDate(selectedDate)}
            </DialogTitle>
            <DialogDescription>
              {selectedDateLeaves.length} employee
              {selectedDateLeaves.length !== 1 ? "s" : ""} on leave
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-3">
              {selectedDateLeaves.map((leave) => {
                const config = leaveTypeConfig[leave.leaveType];
                return (
                  <div
                    key={leave.id}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${config.color}`}
                    >
                      <span className="text-sm font-bold">
                        {leave.employee.firstName[0]}
                        {leave.employee.lastName[0]}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {leave.employee.firstName} {leave.employee.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {config.label} &middot; {leave.totalDays} day
                        {leave.totalDays !== 1 ? "s" : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(leave.startDate)} -{" "}
                        {formatDate(leave.endDate)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        leave.status === "HR_APPROVED"
                          ? "success"
                          : leave.status === "MANAGER_APPROVED"
                            ? "default"
                            : "warning"
                      }
                    >
                      {leave.status === "HR_APPROVED"
                        ? "Approved"
                        : leave.status === "MANAGER_APPROVED"
                          ? "Manager OK"
                          : "Pending"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
