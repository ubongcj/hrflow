"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getBusinessDays, formatDate } from "@/lib/utils";
import type { LeaveBalance, LeaveType } from "@prisma/client";
import {
  ArrowLeft,
  Calendar,
  Upload,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Palmtree,
  Stethoscope,
  Baby,
  GraduationCap,
  Heart,
  Clock,
} from "lucide-react";

const LEAVE_TYPES: {
  value: LeaveType;
  label: string;
  icon: typeof Palmtree;
  requiresAttachment?: boolean;
}[] = [
  { value: "ANNUAL", label: "Annual Leave", icon: Palmtree },
  {
    value: "SICK",
    label: "Sick Leave",
    icon: Stethoscope,
    requiresAttachment: true,
  },
  { value: "MATERNITY", label: "Maternity Leave", icon: Baby },
  { value: "PATERNITY", label: "Paternity Leave", icon: Baby },
  { value: "UNPAID", label: "Unpaid Leave", icon: Clock },
  { value: "COMPASSIONATE", label: "Compassionate Leave", icon: Heart },
  { value: "STUDY", label: "Study Leave", icon: GraduationCap },
];

async function fetchLeaveBalances(): Promise<LeaveBalance[]> {
  const res = await fetch("/api/leave/balances");
  if (!res.ok) throw new Error("Failed to fetch leave balances");
  return res.json();
}

async function checkOverlap(
  startDate: string,
  endDate: string
): Promise<{ overlapping: boolean; conflicts: string[] }> {
  const res = await fetch(
    `/api/leave/check-overlap?startDate=${startDate}&endDate=${endDate}`
  );
  if (!res.ok) throw new Error("Failed to check overlap");
  return res.json();
}

interface FormErrors {
  leaveType?: string;
  startDate?: string;
  endDate?: string;
  reason?: string;
  attachment?: string;
  balance?: string;
  overlap?: string;
}

export default function NewLeaveRequestPage() {
  const router = useRouter();

  const [leaveType, setLeaveType] = useState<LeaveType | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const { data: balances = [], isLoading: balancesLoading } = useQuery({
    queryKey: ["leave-balances"],
    queryFn: fetchLeaveBalances,
  });

  const balanceMap = useMemo(() => {
    return balances.reduce(
      (acc, b) => {
        acc[b.leaveType] = b;
        return acc;
      },
      {} as Record<string, LeaveBalance>
    );
  }, [balances]);

  const selectedBalance = leaveType ? balanceMap[leaveType] : null;
  const remaining = selectedBalance
    ? selectedBalance.entitled + selectedBalance.carriedOver - selectedBalance.used - selectedBalance.pending
    : null;

  const businessDays = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) return 0;
    return getBusinessDays(start, end);
  }, [startDate, endDate]);

  const selectedLeaveTypeConfig = LEAVE_TYPES.find((t) => t.value === leaveType);

  const { data: overlapCheck, isFetching: checkingOverlap } = useQuery({
    queryKey: ["leave-overlap", startDate, endDate],
    queryFn: () => checkOverlap(startDate, endDate),
    enabled: !!startDate && !!endDate && new Date(endDate) >= new Date(startDate),
  });

  const validate = useCallback((): FormErrors => {
    const newErrors: FormErrors = {};

    if (!leaveType) {
      newErrors.leaveType = "Please select a leave type";
    }

    if (!startDate) {
      newErrors.startDate = "Start date is required";
    }

    if (!endDate) {
      newErrors.endDate = "End date is required";
    }

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      newErrors.endDate = "End date must be after start date";
    }

    if (startDate && new Date(startDate) < new Date(new Date().toDateString())) {
      newErrors.startDate = "Start date cannot be in the past";
    }

    if (!reason.trim()) {
      newErrors.reason = "Please provide a reason for your leave request";
    }

    if (reason.trim().length > 0 && reason.trim().length < 10) {
      newErrors.reason = "Reason must be at least 10 characters";
    }

    if (
      selectedLeaveTypeConfig?.requiresAttachment &&
      !attachment &&
      leaveType === "SICK" &&
      businessDays > 2
    ) {
      newErrors.attachment =
        "A medical certificate is required for sick leave longer than 2 days";
    }

    if (remaining !== null && businessDays > remaining && leaveType !== "UNPAID") {
      newErrors.balance = `Insufficient balance. You have ${remaining} day(s) remaining but are requesting ${businessDays} day(s).`;
    }

    if (overlapCheck?.overlapping) {
      newErrors.overlap = "You already have an approved/pending leave request that overlaps with these dates.";
    }

    return newErrors;
  }, [
    leaveType,
    startDate,
    endDate,
    reason,
    attachment,
    businessDays,
    remaining,
    selectedLeaveTypeConfig,
    overlapCheck,
  ]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append("leaveType", leaveType);
      formData.append("startDate", startDate);
      formData.append("endDate", endDate);
      formData.append("totalDays", businessDays.toString());
      formData.append("reason", reason.trim());
      if (attachment) {
        formData.append("attachment", attachment);
      }

      const res = await fetch("/api/leave", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to submit leave request");
      }

      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      setTimeout(() => {
        router.push("/leave");
      }, 2000);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length === 0) {
      submitMutation.mutate();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrors((prev) => ({
          ...prev,
          attachment: "File size must be less than 5MB",
        }));
        return;
      }
      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
      ];
      if (!allowedTypes.includes(file.type)) {
        setErrors((prev) => ({
          ...prev,
          attachment: "Only PDF, JPEG, PNG, or WebP files are allowed",
        }));
        return;
      }
      setAttachment(file);
      setErrors((prev) => {
        const { attachment: _, ...rest } = prev;
        return rest;
      });
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="mb-2 text-xl font-bold">Leave Request Submitted</h2>
            <p className="mb-4 text-muted-foreground">
              Your leave request has been submitted successfully and is pending
              approval. You will be notified once it is reviewed.
            </p>
            <p className="text-sm text-muted-foreground">
              Redirecting to leave management...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/leave">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Request Leave</h1>
          <p className="text-muted-foreground">
            Fill in the details below to submit a leave request
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Leave Type Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Leave Type</CardTitle>
            <CardDescription>
              Select the type of leave you want to request
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {LEAVE_TYPES.map((type) => {
                const Icon = type.icon;
                const isSelected = leaveType === type.value;
                const balance = balanceMap[type.value];
                const avail = balance
                  ? balance.entitled + balance.carriedOver - balance.used - balance.pending
                  : null;

                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => {
                      setLeaveType(type.value);
                      setErrors((prev) => {
                        const { leaveType: _, balance: __, ...rest } = prev;
                        return rest;
                      });
                    }}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all hover:border-primary/50 hover:shadow-sm ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border"
                    }`}
                  >
                    <Icon
                      className={`h-6 w-6 ${
                        isSelected ? "text-primary" : "text-muted-foreground"
                      }`}
                    />
                    <span className="text-xs font-medium">{type.label}</span>
                    {avail !== null && (
                      <Badge
                        variant={avail > 0 ? "secondary" : "destructive"}
                        className="text-[10px]"
                      >
                        {avail} day{avail !== 1 ? "s" : ""} left
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
            {errors.leaveType && (
              <p className="flex items-center gap-1 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {errors.leaveType}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Leave Balance Info */}
        {leaveType && selectedBalance && (
          <Card className="border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-6 text-sm">
                <div>
                  <span className="text-muted-foreground">Entitled:</span>{" "}
                  <span className="font-semibold">
                    {selectedBalance.entitled} days
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Carried Over:</span>{" "}
                  <span className="font-semibold">
                    {selectedBalance.carriedOver} days
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Used:</span>{" "}
                  <span className="font-semibold">
                    {selectedBalance.used} days
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Pending:</span>{" "}
                  <span className="font-semibold">
                    {selectedBalance.pending} days
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Remaining:</span>{" "}
                  <span
                    className={`font-bold ${
                      remaining !== null && remaining <= 0
                        ? "text-destructive"
                        : "text-emerald-600"
                    }`}
                  >
                    {remaining} days
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Date Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Leave Dates</CardTitle>
            <CardDescription>
              Select the start and end dates of your leave
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setErrors((prev) => {
                      const { startDate: _, overlap: __, ...rest } = prev;
                      return rest;
                    });
                  }}
                  error={!!errors.startDate}
                  min={new Date().toISOString().split("T")[0]}
                />
                {errors.startDate && (
                  <p className="flex items-center gap-1 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    {errors.startDate}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setErrors((prev) => {
                      const { endDate: _, overlap: __, ...rest } = prev;
                      return rest;
                    });
                  }}
                  error={!!errors.endDate}
                  min={startDate || new Date().toISOString().split("T")[0]}
                />
                {errors.endDate && (
                  <p className="flex items-center gap-1 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    {errors.endDate}
                  </p>
                )}
              </div>
            </div>

            {/* Business Days Calculation */}
            {startDate && endDate && businessDays > 0 && (
              <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3">
                <Calendar className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">
                    {businessDays} business day{businessDays !== 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(startDate)} - {formatDate(endDate)} (weekends
                    excluded)
                  </p>
                </div>
              </div>
            )}

            {checkingOverlap && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking for overlapping requests...
              </div>
            )}

            {errors.overlap && (
              <p className="flex items-center gap-1 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {errors.overlap}
              </p>
            )}

            {errors.balance && (
              <p className="flex items-center gap-1 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {errors.balance}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Reason & Attachment */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Details</CardTitle>
            <CardDescription>
              Provide a reason and any supporting documents
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reason">Reason for Leave</Label>
              <Textarea
                id="reason"
                placeholder="Please describe the reason for your leave request..."
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setErrors((prev) => {
                    const { reason: _, ...rest } = prev;
                    return rest;
                  });
                }}
                rows={4}
                error={!!errors.reason}
              />
              <div className="flex justify-between">
                {errors.reason && (
                  <p className="flex items-center gap-1 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" />
                    {errors.reason}
                  </p>
                )}
                <p className="ml-auto text-xs text-muted-foreground">
                  {reason.length}/500
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="attachment">
                Attachment{" "}
                {selectedLeaveTypeConfig?.requiresAttachment && businessDays > 2 ? (
                  <span className="text-destructive">(Required)</span>
                ) : (
                  <span className="text-muted-foreground">(Optional)</span>
                )}
              </Label>
              {leaveType === "SICK" && (
                <p className="text-xs text-muted-foreground">
                  A medical certificate is required for sick leave exceeding 2 days.
                </p>
              )}
              <div className="flex items-center gap-3">
                <label
                  htmlFor="attachment"
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 transition-colors hover:border-primary hover:bg-muted/50"
                >
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">
                      {attachment ? attachment.name : "Choose file"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PDF, JPEG, PNG or WebP up to 5MB
                    </p>
                  </div>
                </label>
                <input
                  id="attachment"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {attachment && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setAttachment(null)}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {errors.attachment && (
                <p className="flex items-center gap-1 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  {errors.attachment}
                </p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Button variant="outline" type="button" asChild>
              <Link href="/leave">Cancel</Link>
            </Button>
            <Button
              type="submit"
              disabled={submitMutation.isPending}
              className="w-full sm:w-auto"
            >
              {submitMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Leave Request"
              )}
            </Button>
          </CardFooter>
        </Card>

        {submitMutation.isError && (
          <Card className="border-destructive">
            <CardContent className="flex items-center gap-3 p-4">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <p className="text-sm text-destructive">
                {submitMutation.error instanceof Error
                  ? submitMutation.error.message
                  : "An error occurred while submitting your request. Please try again."}
              </p>
            </CardContent>
          </Card>
        )}
      </form>
    </div>
  );
}
