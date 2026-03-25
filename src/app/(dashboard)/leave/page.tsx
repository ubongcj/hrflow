"use client";

import { useState } from "react";
import Link from "next/link";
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
import { LeaveCalendar } from "@/components/leave/leave-calendar";
import { LeaveApprovalCard } from "@/components/leave/leave-approval-card";
import { formatDate } from "@/lib/utils";
import type {
  LeaveRequest,
  LeaveBalance,
  LeaveType,
  LeaveStatus,
  Employee,
} from "@prisma/client";
import {
  Plus,
  Calendar,
  Palmtree,
  Stethoscope,
  Baby,
  GraduationCap,
  Heart,
  Clock,
  Filter,
  Search,
} from "lucide-react";

type LeaveRequestWithEmployee = LeaveRequest & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
};

const LEAVE_TYPE_CONFIG: Record<
  LeaveType,
  { label: string; color: string; icon: typeof Palmtree }
> = {
  ANNUAL: { label: "Annual", color: "bg-blue-500", icon: Palmtree },
  SICK: { label: "Sick", color: "bg-red-500", icon: Stethoscope },
  MATERNITY: { label: "Maternity", color: "bg-pink-500", icon: Baby },
  PATERNITY: { label: "Paternity", color: "bg-indigo-500", icon: Baby },
  UNPAID: { label: "Unpaid", color: "bg-gray-500", icon: Clock },
  COMPASSIONATE: { label: "Compassionate", color: "bg-purple-500", icon: Heart },
  STUDY: { label: "Study", color: "bg-amber-500", icon: GraduationCap },
};

const STATUS_VARIANT: Record<
  LeaveStatus,
  "default" | "secondary" | "destructive" | "success" | "warning" | "outline"
> = {
  PENDING: "warning",
  MANAGER_APPROVED: "default",
  HR_APPROVED: "success",
  REJECTED: "destructive",
  CANCELLED: "secondary",
};

const STATUS_LABEL: Record<LeaveStatus, string> = {
  PENDING: "Pending",
  MANAGER_APPROVED: "Manager Approved",
  HR_APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

async function fetchLeaveBalances(): Promise<LeaveBalance[]> {
  const res = await fetch("/api/leave/balances");
  if (!res.ok) throw new Error("Failed to fetch leave balances");
  return res.json();
}

async function fetchLeaveRequests(params: {
  status?: string;
  type?: string;
  startDate?: string;
  endDate?: string;
  scope?: string;
}): Promise<LeaveRequestWithEmployee[]> {
  const searchParams = new URLSearchParams();
  if (params.status && params.status !== "ALL")
    searchParams.set("status", params.status);
  if (params.type && params.type !== "ALL")
    searchParams.set("type", params.type);
  if (params.startDate) searchParams.set("startDate", params.startDate);
  if (params.endDate) searchParams.set("endDate", params.endDate);
  if (params.scope) searchParams.set("scope", params.scope);
  const res = await fetch(`/api/leave?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch leave requests");
  return res.json();
}

async function fetchTeamLeaveRequests(): Promise<LeaveRequestWithEmployee[]> {
  const res = await fetch("/api/leave?scope=team&status=PENDING");
  if (!res.ok) throw new Error("Failed to fetch team leave requests");
  return res.json();
}

export default function LeavePage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const isManager =
    session?.user?.role === "HR_ADMIN" ||
    session?.user?.role === "SUPER_ADMIN" ||
    session?.user?.role === "DEPARTMENT_MANAGER";

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const {
    data: balances = [],
    isLoading: balancesLoading,
  } = useQuery({
    queryKey: ["leave-balances"],
    queryFn: fetchLeaveBalances,
  });

  const {
    data: leaveRequests = [],
    isLoading: requestsLoading,
  } = useQuery({
    queryKey: [
      "leave-requests",
      statusFilter,
      typeFilter,
      startDateFilter,
      endDateFilter,
      isManager ? "team" : "my",
    ],
    queryFn: () =>
      fetchLeaveRequests({
        status: statusFilter,
        type: typeFilter,
        startDate: startDateFilter,
        endDate: endDateFilter,
        scope: isManager ? "team" : "my",
      }),
  });

  const {
    data: pendingApprovals = [],
    isLoading: approvalsLoading,
  } = useQuery({
    queryKey: ["pending-approvals"],
    queryFn: fetchTeamLeaveRequests,
    enabled: isManager,
  });

  const approvalMutation = useMutation({
    mutationFn: async ({
      id,
      action,
      note,
    }: {
      id: string;
      action: "approve" | "reject";
      note?: string;
    }) => {
      const res = await fetch(`/api/leave/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      if (!res.ok) throw new Error(`Failed to ${action} leave request`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
    },
  });

  const balanceMap = balances.reduce(
    (acc, b) => {
      acc[b.leaveType] = b;
      return acc;
    },
    {} as Record<string, LeaveBalance>
  );

  const filteredRequests = leaveRequests.filter((req) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const name = `${req.employee.firstName} ${req.employee.lastName}`.toLowerCase();
    return (
      name.includes(q) ||
      req.employee.employeeId.toLowerCase().includes(q) ||
      req.leaveType.toLowerCase().includes(q)
    );
  });

  const leaveBalanceCards = [
    {
      type: "ANNUAL" as LeaveType,
      label: "Annual Leave",
      total: 20,
      icon: Palmtree,
      iconColor: "text-blue-600",
      iconBg: "bg-blue-100",
    },
    {
      type: "SICK" as LeaveType,
      label: "Sick Leave",
      total: 10,
      icon: Stethoscope,
      iconColor: "text-red-600",
      iconBg: "bg-red-100",
    },
    {
      type: "MATERNITY" as LeaveType,
      label: "Maternity Leave",
      total: 90,
      icon: Baby,
      iconColor: "text-pink-600",
      iconBg: "bg-pink-100",
    },
    {
      type: "COMPASSIONATE" as LeaveType,
      label: "Compassionate",
      total: 5,
      icon: Heart,
      iconColor: "text-purple-600",
      iconBg: "bg-purple-100",
    },
  ];

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leave Management</h1>
          <p className="text-muted-foreground">
            {isManager
              ? "Review and manage team leave requests"
              : "View and request time off"}
          </p>
        </div>
        <Button asChild>
          <Link href="/leave/new">
            <Plus className="mr-2 h-4 w-4" />
            Request Leave
          </Link>
        </Button>
      </div>

      {/* Leave Balance Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {leaveBalanceCards.map((card) => {
          const balance = balanceMap[card.type];
          const used = balance?.used ?? 0;
          const entitled = balance?.entitled ?? card.total;
          const remaining = entitled - used;
          return (
            <KpiCard
              key={card.type}
              label={card.label}
              value={`${remaining}/${entitled} days`}
              icon={card.icon}
              iconColor={card.iconColor}
              iconBg={card.iconBg}
              loading={balancesLoading}
              change={entitled > 0 ? -((used / entitled) * 100) : undefined}
              changeLabel="used"
            />
          );
        })}
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue={isManager ? "approvals" : "requests"} className="space-y-4">
        <TabsList className="flex-wrap">
          {isManager && (
            <TabsTrigger value="approvals" className="relative">
              Pending Approvals
              {pendingApprovals.length > 0 && (
                <span className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                  {pendingApprovals.length}
                </span>
              )}
            </TabsTrigger>
          )}
          <TabsTrigger value="requests">
            {isManager ? "All Requests" : "My Leaves"}
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <Calendar className="mr-1.5 h-4 w-4" />
            Calendar
          </TabsTrigger>
        </TabsList>

        {/* Pending Approvals Tab (Manager only) */}
        {isManager && (
          <TabsContent value="approvals" className="space-y-4">
            {approvalsLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <div className="space-y-3">
                        <Skeleton className="h-5 w-40" />
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-20 w-full" />
                        <div className="flex gap-2">
                          <Skeleton className="h-9 w-24" />
                          <Skeleton className="h-9 w-24" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : pendingApprovals.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Calendar className="mb-4 h-12 w-12 text-muted-foreground" />
                  <h3 className="text-lg font-semibold">No pending approvals</h3>
                  <p className="text-sm text-muted-foreground">
                    All leave requests have been reviewed.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pendingApprovals.map((request) => (
                  <LeaveApprovalCard
                    key={request.id}
                    request={request}
                    balance={balanceMap[request.leaveType]}
                    onApprove={(note) =>
                      approvalMutation.mutate({
                        id: request.id,
                        action: "approve",
                        note,
                      })
                    }
                    onReject={(note) =>
                      approvalMutation.mutate({
                        id: request.id,
                        action: "reject",
                        note,
                      })
                    }
                    isLoading={approvalMutation.isPending}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        )}

        {/* All Requests / My Leaves Tab */}
        <TabsContent value="requests" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-end">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search by name or employee ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full md:w-[160px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="MANAGER_APPROVED">Manager Approved</SelectItem>
                    <SelectItem value="HR_APPROVED">Approved</SelectItem>
                    <SelectItem value="REJECTED">Rejected</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-full md:w-[160px]">
                    <SelectValue placeholder="Leave Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    <SelectItem value="ANNUAL">Annual</SelectItem>
                    <SelectItem value="SICK">Sick</SelectItem>
                    <SelectItem value="MATERNITY">Maternity</SelectItem>
                    <SelectItem value="PATERNITY">Paternity</SelectItem>
                    <SelectItem value="UNPAID">Unpaid</SelectItem>
                    <SelectItem value="COMPASSIONATE">Compassionate</SelectItem>
                    <SelectItem value="STUDY">Study</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  placeholder="Start Date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="w-full md:w-[160px]"
                />
                <Input
                  type="date"
                  placeholder="End Date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="w-full md:w-[160px]"
                />
                {(statusFilter !== "ALL" ||
                  typeFilter !== "ALL" ||
                  startDateFilter ||
                  endDateFilter ||
                  searchQuery) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setStatusFilter("ALL");
                      setTypeFilter("ALL");
                      setStartDateFilter("");
                      setEndDateFilter("");
                      setSearchQuery("");
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Requests Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {isManager ? "All Leave Requests" : "My Leave Requests"}
              </CardTitle>
              <CardDescription>
                {filteredRequests.length} request
                {filteredRequests.length !== 1 ? "s" : ""} found
              </CardDescription>
            </CardHeader>
            <CardContent>
              {requestsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Calendar className="mb-4 h-12 w-12 text-muted-foreground" />
                  <h3 className="text-lg font-semibold">No leave requests</h3>
                  <p className="text-sm text-muted-foreground">
                    {searchQuery || statusFilter !== "ALL" || typeFilter !== "ALL"
                      ? "Try adjusting your filters"
                      : "No leave requests have been submitted yet."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {isManager && <TableHead>Employee</TableHead>}
                        <TableHead>Type</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead>End Date</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Submitted</TableHead>
                        {isManager && <TableHead>Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequests.map((request) => {
                        const config = LEAVE_TYPE_CONFIG[request.leaveType];
                        return (
                          <TableRow key={request.id}>
                            {isManager && (
                              <TableCell className="font-medium">
                                <div>
                                  <p>
                                    {request.employee.firstName}{" "}
                                    {request.employee.lastName}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {request.employee.employeeId}
                                  </p>
                                </div>
                              </TableCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div
                                  className={`h-2 w-2 rounded-full ${config.color}`}
                                />
                                {config.label}
                              </div>
                            </TableCell>
                            <TableCell>{formatDate(request.startDate)}</TableCell>
                            <TableCell>{formatDate(request.endDate)}</TableCell>
                            <TableCell>
                              {request.totalDays} day
                              {request.totalDays !== 1 ? "s" : ""}
                            </TableCell>
                            <TableCell>
                              <Badge variant={STATUS_VARIANT[request.status]}>
                                {STATUS_LABEL[request.status]}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(request.createdAt)}
                            </TableCell>
                            {isManager && (
                              <TableCell>
                                {request.status === "PENDING" && (
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                                      onClick={() =>
                                        approvalMutation.mutate({
                                          id: request.id,
                                          action: "approve",
                                        })
                                      }
                                      disabled={approvalMutation.isPending}
                                    >
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                      onClick={() =>
                                        approvalMutation.mutate({
                                          id: request.id,
                                          action: "reject",
                                        })
                                      }
                                      disabled={approvalMutation.isPending}
                                    >
                                      Reject
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                            )}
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

        {/* Calendar Tab */}
        <TabsContent value="calendar">
          <LeaveCalendar
            leaveRequests={leaveRequests}
            leaveTypeConfig={LEAVE_TYPE_CONFIG}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
