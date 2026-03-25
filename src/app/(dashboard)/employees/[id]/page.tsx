"use client";

import { useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmployeeForm } from "@/components/employees/employee-form";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { UpdateEmployeeInput } from "@/lib/validations/employee";
import {
  ArrowLeft,
  Pencil,
  ArrowUpRight,
  Repeat,
  UserX,
  LogOut,
  Mail,
  Phone,
  MapPin,
  Building,
  Calendar,
  Briefcase,
  DollarSign,
  FileText,
  Clock,
  BarChart3,
  User,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

// ---- types ----

interface EmployeeDetail {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  email: string;
  workEmail: string;
  personalEmail?: string | null;
  phone?: string | null;
  alternatePhone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  nationality?: string | null;
  stateOfOrigin?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  emergencyRelation?: string | null;
  department?: { id: string; name: string } | null;
  position?: { id: string; title: string } | null;
  manager?: { id: string; firstName: string; lastName: string } | null;
  employmentStatus: string;
  employmentType: string;
  hireDate: string;
  probationEndDate?: string | null;
  confirmationDate?: string | null;
  terminationDate?: string | null;
  terminationReason?: string | null;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  medicalAllowance: number;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankSortCode?: string | null;
  taxId?: string | null;
  pensionId?: string | null;
  nhfId?: string | null;
  ninNumber?: string | null;
  avatarUrl?: string | null;
  documents?: DocumentItem[];
  leaveHistory?: LeaveItem[];
  attendanceRecords?: AttendanceItem[];
  performanceReviews?: PerformanceItem[];
  createdAt: string;
}

interface DocumentItem {
  id: string;
  name: string;
  type: string;
  url: string;
  uploadedAt: string;
}

interface LeaveItem {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  status: string;
  days: number;
  reason?: string;
}

interface AttendanceItem {
  id: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: string;
  hoursWorked?: number;
}

interface PerformanceItem {
  id: string;
  period: string;
  rating: number;
  reviewerName: string;
  comments?: string;
  createdAt: string;
}

// ---- helpers ----

const STATUS_MAP: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "outline" }> = {
  ACTIVE: { label: "Active", variant: "success" },
  ON_LEAVE: { label: "On Leave", variant: "warning" },
  SUSPENDED: { label: "Suspended", variant: "destructive" },
  TERMINATED: { label: "Terminated", variant: "destructive" },
  RESIGNED: { label: "Resigned", variant: "secondary" },
  RETIRED: { label: "Retired", variant: "outline" },
};

const TYPE_LABELS: Record<string, string> = {
  FULL_TIME: "Full-Time",
  PART_TIME: "Part-Time",
  CONTRACT: "Contract",
  INTERN: "Intern",
  TEMPORARY: "Temporary",
};

const TABS = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "personal", label: "Personal", icon: User },
  { id: "employment", label: "Employment", icon: Briefcase },
  { id: "salary", label: "Salary", icon: DollarSign },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "leave", label: "Leave History", icon: Calendar },
  { id: "attendance", label: "Attendance", icon: Clock },
  { id: "performance", label: "Performance", icon: BarChart3 },
] as const;

type TabId = (typeof TABS)[number]["id"];

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-sm">{value ?? "---"}</span>
    </div>
  );
}

function getInitials(first: string, last: string) {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

// ---- skeleton ----

function PageSkeleton() {
  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex items-center gap-4">
        <div className="h-8 w-8 animate-pulse rounded bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-48 animate-pulse rounded-xl bg-muted lg:col-span-1" />
        <div className="h-48 animate-pulse rounded-xl bg-muted lg:col-span-2" />
      </div>
    </div>
  );
}

// ---- main page ----

export default function EmployeeDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const employeeId = params.id as string;

  const initialEdit = searchParams.get("edit") === "true";
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [isEditing, setIsEditing] = useState(initialEdit);
  const [actionDialog, setActionDialog] = useState<string | null>(null);

  // Fetch employee
  const {
    data: employee,
    isLoading,
    isError,
  } = useQuery<EmployeeDetail>({
    queryKey: ["employee", employeeId],
    queryFn: async () => {
      const res = await fetch(`/api/employees/${employeeId}`);
      if (!res.ok) throw new Error("Failed to fetch employee");
      const json = await res.json();
      return json.data ?? json;
    },
    enabled: !!employeeId,
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: UpdateEmployeeInput) => {
      const res = await fetch(`/api/employees/${employeeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to update employee");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      setIsEditing(false);
    },
  });

  // Action mutation (promote, transfer, terminate, offboard)
  const actionMutation = useMutation({
    mutationFn: async ({
      action,
      payload,
    }: {
      action: string;
      payload?: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/employees/${employeeId}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      if (!res.ok) throw new Error(`Action ${action} failed`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      setActionDialog(null);
    },
  });

  if (isLoading) return <PageSkeleton />;

  if (isError || !employee) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <AlertTriangle className="h-12 w-12 text-destructive" />
        <h2 className="mt-4 text-xl font-semibold">Employee Not Found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The employee you are looking for does not exist or has been removed.
        </p>
        <Button asChild className="mt-6" variant="outline">
          <Link href="/employees">Back to Employees</Link>
        </Button>
      </div>
    );
  }

  // Edit mode
  if (isEditing) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setIsEditing(false)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Edit {employee.firstName} {employee.lastName}
            </h1>
            <p className="text-muted-foreground">
              Update employee information.
            </p>
          </div>
        </div>

        {updateMutation.isError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {updateMutation.error.message}
          </div>
        )}

        <EmployeeForm
          isEdit
          defaultValues={{
            firstName: employee.firstName,
            lastName: employee.lastName,
            middleName: employee.middleName,
            dateOfBirth: employee.dateOfBirth ? new Date(employee.dateOfBirth) : undefined,
            gender: employee.gender as undefined,
            maritalStatus: employee.maritalStatus as undefined,
            nationality: employee.nationality,
            stateOfOrigin: employee.stateOfOrigin,
            phone: employee.phone,
            alternatePhone: employee.alternatePhone,
            personalEmail: employee.personalEmail,
            address: employee.address,
            city: employee.city,
            state: employee.state,
            country: employee.country ?? "Nigeria",
            postalCode: employee.postalCode,
            emergencyName: employee.emergencyName,
            emergencyPhone: employee.emergencyPhone,
            emergencyRelation: employee.emergencyRelation,
            workEmail: employee.workEmail,
            departmentId: employee.department?.id ?? "",
            positionId: employee.position?.id,
            managerId: employee.manager?.id,
            employmentType: employee.employmentType as "FULL_TIME",
            hireDate: new Date(employee.hireDate),
            probationEndDate: employee.probationEndDate
              ? new Date(employee.probationEndDate)
              : undefined,
            basicSalary: employee.basicSalary,
            housingAllowance: employee.housingAllowance,
            transportAllowance: employee.transportAllowance,
            medicalAllowance: employee.medicalAllowance,
            bankName: employee.bankName,
            bankAccountNo: employee.bankAccountNo,
            bankSortCode: employee.bankSortCode,
            taxId: employee.taxId,
            pensionId: employee.pensionId,
            nhfId: employee.nhfId,
            ninNumber: employee.ninNumber,
          }}
          onSubmit={async (data) => {
            const { email, password, ...updateData } = data as Record<string, unknown>;
            await updateMutation.mutateAsync(updateData as UpdateEmployeeInput);
          }}
        />
      </div>
    );
  }

  const status = STATUS_MAP[employee.employmentStatus] ?? {
    label: employee.employmentStatus,
    variant: "secondary" as const,
  };

  const grossSalary =
    employee.basicSalary +
    employee.housingAllowance +
    employee.transportAllowance +
    employee.medicalAllowance;

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      {/* Back + header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/employees">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Employee Profile</h1>
        </div>
      </div>

      {/* Profile header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary">
                {employee.avatarUrl ? (
                  <img
                    src={employee.avatarUrl}
                    alt=""
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  getInitials(employee.firstName, employee.lastName)
                )}
              </div>
              <div>
                <h2 className="text-xl font-bold">
                  {employee.firstName}{" "}
                  {employee.middleName ? `${employee.middleName} ` : ""}
                  {employee.lastName}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {employee.position?.title ?? "No position"} &middot;{" "}
                  {employee.department?.name ?? "No department"}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={status.variant}>{status.label}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {employee.employeeId}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionDialog("promote")}
              >
                <ArrowUpRight className="mr-2 h-3.5 w-3.5" />
                Promote
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionDialog("transfer")}
              >
                <Repeat className="mr-2 h-3.5 w-3.5" />
                Transfer
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setActionDialog("terminate")}
              >
                <UserX className="mr-2 h-3.5 w-3.5" />
                Terminate
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionDialog("offboard")}
              >
                <LogOut className="mr-2 h-3.5 w-3.5" />
                Offboard
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/50"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === "overview" && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Mail className="h-4 w-4" /> Contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Work Email" value={employee.workEmail} />
              <InfoRow label="Personal Email" value={employee.personalEmail} />
              <InfoRow label="Phone" value={employee.phone} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Building className="h-4 w-4" /> Employment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Department" value={employee.department?.name} />
              <InfoRow label="Position" value={employee.position?.title} />
              <InfoRow
                label="Manager"
                value={
                  employee.manager
                    ? `${employee.manager.firstName} ${employee.manager.lastName}`
                    : null
                }
              />
              <InfoRow
                label="Employment Type"
                value={TYPE_LABELS[employee.employmentType] ?? employee.employmentType}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Calendar className="h-4 w-4" /> Dates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Hire Date" value={formatDate(employee.hireDate)} />
              <InfoRow
                label="Probation End"
                value={
                  employee.probationEndDate
                    ? formatDate(employee.probationEndDate)
                    : null
                }
              />
              <InfoRow
                label="Confirmation"
                value={
                  employee.confirmationDate
                    ? formatDate(employee.confirmationDate)
                    : null
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <DollarSign className="h-4 w-4" /> Compensation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow
                label="Basic Salary"
                value={formatCurrency(employee.basicSalary)}
              />
              <InfoRow
                label="Gross Monthly"
                value={formatCurrency(grossSalary)}
              />
              <InfoRow
                label="Annual Gross"
                value={formatCurrency(grossSalary * 12)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Phone className="h-4 w-4" /> Emergency Contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Name" value={employee.emergencyName} />
              <InfoRow label="Phone" value={employee.emergencyPhone} />
              <InfoRow label="Relationship" value={employee.emergencyRelation} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <MapPin className="h-4 w-4" /> Address
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Street" value={employee.address} />
              <InfoRow
                label="City / State"
                value={
                  [employee.city, employee.state].filter(Boolean).join(", ") ||
                  null
                }
              />
              <InfoRow label="Country" value={employee.country} />
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "personal" && (
        <Card>
          <CardContent className="p-6">
            <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow label="First Name" value={employee.firstName} />
              <InfoRow label="Last Name" value={employee.lastName} />
              <InfoRow label="Middle Name" value={employee.middleName} />
              <InfoRow
                label="Date of Birth"
                value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : null}
              />
              <InfoRow label="Gender" value={employee.gender} />
              <InfoRow label="Marital Status" value={employee.maritalStatus} />
              <InfoRow label="Nationality" value={employee.nationality} />
              <InfoRow label="State of Origin" value={employee.stateOfOrigin} />
              <InfoRow label="NIN Number" value={employee.ninNumber} />
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "employment" && (
        <Card>
          <CardContent className="p-6">
            <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow label="Employee ID" value={employee.employeeId} />
              <InfoRow label="Department" value={employee.department?.name} />
              <InfoRow label="Position" value={employee.position?.title} />
              <InfoRow
                label="Manager"
                value={
                  employee.manager
                    ? `${employee.manager.firstName} ${employee.manager.lastName}`
                    : null
                }
              />
              <InfoRow label="Status" value={status.label} />
              <InfoRow
                label="Type"
                value={TYPE_LABELS[employee.employmentType] ?? employee.employmentType}
              />
              <InfoRow label="Hire Date" value={formatDate(employee.hireDate)} />
              <InfoRow
                label="Probation End"
                value={employee.probationEndDate ? formatDate(employee.probationEndDate) : null}
              />
              <InfoRow
                label="Confirmation Date"
                value={employee.confirmationDate ? formatDate(employee.confirmationDate) : null}
              />
              <InfoRow label="Work Email" value={employee.workEmail} />
              {employee.terminationDate && (
                <>
                  <InfoRow
                    label="Termination Date"
                    value={formatDate(employee.terminationDate)}
                  />
                  <InfoRow
                    label="Termination Reason"
                    value={employee.terminationReason}
                  />
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "salary" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Compensation Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                <InfoRow label="Basic Salary" value={formatCurrency(employee.basicSalary)} />
                <InfoRow label="Housing Allowance" value={formatCurrency(employee.housingAllowance)} />
                <InfoRow label="Transport Allowance" value={formatCurrency(employee.transportAllowance)} />
                <InfoRow label="Medical Allowance" value={formatCurrency(employee.medicalAllowance)} />
                <InfoRow label="Gross Monthly" value={formatCurrency(grossSalary)} />
                <InfoRow label="Annual Gross" value={formatCurrency(grossSalary * 12)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bank & Statutory</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                <InfoRow label="Bank Name" value={employee.bankName} />
                <InfoRow label="Account Number" value={employee.bankAccountNo} />
                <InfoRow label="Sort Code" value={employee.bankSortCode} />
                <InfoRow label="Tax ID (TIN)" value={employee.taxId} />
                <InfoRow label="Pension ID" value={employee.pensionId} />
                <InfoRow label="NHF ID" value={employee.nhfId} />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "documents" && (
        <Card>
          <CardContent className="p-6">
            {!employee.documents || employee.documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-sm font-medium">No documents uploaded</p>
                <p className="text-xs text-muted-foreground">
                  Documents will appear here once uploaded.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {employee.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{doc.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {doc.type} &middot; Uploaded{" "}
                          {formatDate(doc.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <a href={doc.url} target="_blank" rel="noopener noreferrer">
                        View
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "leave" && (
        <Card>
          <CardContent className="p-6">
            {!employee.leaveHistory || employee.leaveHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Calendar className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-sm font-medium">No leave records</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left">
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Type</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Start</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">End</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Days</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employee.leaveHistory.map((leave) => (
                      <tr key={leave.id} className="border-b">
                        <td className="px-4 py-3">{leave.type}</td>
                        <td className="px-4 py-3">{formatDate(leave.startDate)}</td>
                        <td className="px-4 py-3">{formatDate(leave.endDate)}</td>
                        <td className="px-4 py-3">{leave.days}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              leave.status === "APPROVED"
                                ? "success"
                                : leave.status === "PENDING"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {leave.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {leave.reason ?? "---"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "attendance" && (
        <Card>
          <CardContent className="p-6">
            {!employee.attendanceRecords ||
            employee.attendanceRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Clock className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-sm font-medium">
                  No attendance records
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left">
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Date</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Check In</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Check Out</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Hours</th>
                      <th className="px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employee.attendanceRecords.map((att) => (
                      <tr key={att.id} className="border-b">
                        <td className="px-4 py-3">{formatDate(att.date)}</td>
                        <td className="px-4 py-3">{att.checkIn ?? "---"}</td>
                        <td className="px-4 py-3">{att.checkOut ?? "---"}</td>
                        <td className="px-4 py-3">
                          {att.hoursWorked != null
                            ? `${att.hoursWorked.toFixed(1)}h`
                            : "---"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              att.status === "PRESENT"
                                ? "success"
                                : att.status === "LATE"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {att.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "performance" && (
        <Card>
          <CardContent className="p-6">
            {!employee.performanceReviews ||
            employee.performanceReviews.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-sm font-medium">
                  No performance reviews
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {employee.performanceReviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-lg border p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{review.period}</p>
                        <p className="text-xs text-muted-foreground">
                          Reviewed by {review.reviewerName} on{" "}
                          {formatDate(review.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-3 w-3 rounded-full ${
                              i < review.rating
                                ? "bg-amber-400"
                                : "bg-muted"
                            }`}
                          />
                        ))}
                        <span className="ml-2 text-sm font-semibold">
                          {review.rating}/5
                        </span>
                      </div>
                    </div>
                    {review.comments && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {review.comments}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Action confirmation dialog */}
      <Dialog
        open={actionDialog !== null}
        onOpenChange={(open) => !open && setActionDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionDialog === "promote" && "Promote Employee"}
              {actionDialog === "transfer" && "Transfer Employee"}
              {actionDialog === "terminate" && "Terminate Employee"}
              {actionDialog === "offboard" && "Start Offboarding"}
            </DialogTitle>
            <DialogDescription>
              {actionDialog === "promote" &&
                `Are you sure you want to initiate a promotion for ${employee.firstName} ${employee.lastName}?`}
              {actionDialog === "transfer" &&
                `Are you sure you want to initiate a transfer for ${employee.firstName} ${employee.lastName}?`}
              {actionDialog === "terminate" &&
                `This will terminate ${employee.firstName} ${employee.lastName}'s employment. This action may be irreversible.`}
              {actionDialog === "offboard" &&
                `This will begin the offboarding process for ${employee.firstName} ${employee.lastName}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant={actionDialog === "terminate" ? "destructive" : "default"}
              disabled={actionMutation.isPending}
              onClick={() => {
                if (actionDialog) {
                  actionMutation.mutate({ action: actionDialog });
                }
              }}
            >
              {actionMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
