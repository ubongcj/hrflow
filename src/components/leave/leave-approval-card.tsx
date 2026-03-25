"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import type { LeaveRequest, LeaveBalance, LeaveType, Employee } from "@prisma/client";
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2,
  Paperclip,
  User,
} from "lucide-react";

type LeaveRequestWithEmployee = LeaveRequest & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
};

const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  ANNUAL: "Annual Leave",
  SICK: "Sick Leave",
  MATERNITY: "Maternity Leave",
  PATERNITY: "Paternity Leave",
  UNPAID: "Unpaid Leave",
  COMPASSIONATE: "Compassionate Leave",
  STUDY: "Study Leave",
};

const LEAVE_TYPE_COLORS: Record<LeaveType, string> = {
  ANNUAL: "bg-blue-500",
  SICK: "bg-red-500",
  MATERNITY: "bg-pink-500",
  PATERNITY: "bg-indigo-500",
  UNPAID: "bg-gray-500",
  COMPASSIONATE: "bg-purple-500",
  STUDY: "bg-amber-500",
};

interface LeaveApprovalCardProps {
  request: LeaveRequestWithEmployee;
  balance?: LeaveBalance;
  onApprove: (note?: string) => void;
  onReject: (note?: string) => void;
  isLoading?: boolean;
}

export function LeaveApprovalCard({
  request,
  balance,
  onApprove,
  onReject,
  isLoading = false,
}: LeaveApprovalCardProps) {
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState("");
  const [action, setAction] = useState<"approve" | "reject" | null>(null);

  const remaining = balance
    ? balance.entitled + balance.carriedOver - balance.used - balance.pending
    : null;

  const handleAction = (type: "approve" | "reject") => {
    if (!showNote) {
      setAction(type);
      setShowNote(true);
      return;
    }
    if (type === "approve") {
      onApprove(note.trim() || undefined);
    } else {
      onReject(note.trim() || undefined);
    }
    setShowNote(false);
    setNote("");
    setAction(null);
  };

  const handleQuickAction = (type: "approve" | "reject") => {
    if (type === "approve") {
      onApprove(undefined);
    } else {
      setAction(type);
      setShowNote(true);
    }
  };

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">
                {request.employee.firstName} {request.employee.lastName}
              </h3>
              <p className="text-xs text-muted-foreground">
                {request.employee.employeeId}
              </p>
            </div>
          </div>
          <Badge
            variant="warning"
            className="shrink-0"
          >
            <Clock className="mr-1 h-3 w-3" />
            Pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pb-3">
        {/* Leave Type */}
        <div className="flex items-center gap-2">
          <div
            className={`h-3 w-3 rounded-full ${LEAVE_TYPE_COLORS[request.leaveType]}`}
          />
          <span className="text-sm font-medium">
            {LEAVE_TYPE_LABELS[request.leaveType]}
          </span>
        </div>

        {/* Dates */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>
            {formatDate(request.startDate)} - {formatDate(request.endDate)}
          </span>
        </div>

        {/* Duration */}
        <div className="flex items-center gap-4 text-sm">
          <div className="rounded-md bg-muted px-2.5 py-1">
            <span className="font-semibold">{request.totalDays}</span>{" "}
            <span className="text-muted-foreground">
              day{request.totalDays !== 1 ? "s" : ""}
            </span>
          </div>
          {remaining !== null && (
            <div className="text-muted-foreground">
              Balance:{" "}
              <span
                className={`font-semibold ${
                  remaining < request.totalDays
                    ? "text-destructive"
                    : "text-emerald-600"
                }`}
              >
                {remaining} day{remaining !== 1 ? "s" : ""}
              </span>{" "}
              remaining
            </div>
          )}
        </div>

        {/* Balance Warning */}
        {remaining !== null && remaining < request.totalDays && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
            <XCircle className="h-4 w-4 shrink-0" />
            Insufficient leave balance for this request.
          </div>
        )}

        {/* Reason */}
        {request.reason && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              Reason
            </p>
            <p className="text-sm">{request.reason}</p>
          </div>
        )}

        {/* Attachment */}
        {request.attachmentUrl && (
          <div className="flex items-center gap-2 text-sm">
            <Paperclip className="h-4 w-4 text-muted-foreground" />
            <a
              href={request.attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline-offset-4 hover:underline"
            >
              View attachment
            </a>
          </div>
        )}

        {/* Submitted info */}
        <p className="text-xs text-muted-foreground">
          Submitted {formatDate(request.createdAt)}
        </p>

        {/* Note Input */}
        {showNote && (
          <div className="space-y-2 border-t pt-3">
            <Label className="text-xs">
              {action === "reject" ? "Rejection reason" : "Approval note"}{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              placeholder={
                action === "reject"
                  ? "Enter a reason for rejection..."
                  : "Add a note for the employee..."
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="text-sm"
            />
          </div>
        )}
      </CardContent>
      <CardFooter className="flex gap-2 border-t pt-4">
        {showNote ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowNote(false);
                setNote("");
                setAction(null);
              }}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant={action === "reject" ? "destructive" : "default"}
              onClick={() => action && handleAction(action)}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : action === "approve" ? (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              ) : (
                <XCircle className="mr-2 h-4 w-4" />
              )}
              {action === "approve" ? "Confirm Approve" : "Confirm Reject"}
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => handleQuickAction("approve")}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-destructive hover:bg-destructive/10"
              onClick={() => handleQuickAction("reject")}
              disabled={isLoading}
            >
              <XCircle className="mr-2 h-4 w-4" />
              Reject
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="shrink-0"
              onClick={() => setShowNote(!showNote)}
              title="Add a note"
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
