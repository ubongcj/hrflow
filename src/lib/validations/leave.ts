import { z } from "zod";

const leaveTypeEnum = z.enum([
  "ANNUAL",
  "SICK",
  "MATERNITY",
  "PATERNITY",
  "UNPAID",
  "COMPASSIONATE",
  "STUDY",
]);

const leaveStatusEnum = z.enum([
  "PENDING",
  "MANAGER_APPROVED",
  "HR_APPROVED",
  "REJECTED",
  "CANCELLED",
]);

export const createLeaveRequestSchema = z
  .object({
    leaveType: leaveTypeEnum,
    startDate: z.coerce.date({ error: "Start date is required" }),
    endDate: z.coerce.date({ error: "End date is required" }),
    reason: z
      .string()
      .min(1, "Reason is required")
      .max(1000, "Reason must be at most 1000 characters"),
    attachmentUrl: z.string().url().optional().nullable(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;

export const leaveApprovalSchema = z.object({
  requestId: z.string().min(1, "Request ID is required"),
  status: z.enum(["MANAGER_APPROVED", "HR_APPROVED", "REJECTED"]),
  approverNote: z.string().max(1000).optional().nullable(),
});

export type LeaveApprovalInput = z.infer<typeof leaveApprovalSchema>;

export const leaveBalanceAdjustmentSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  leaveType: leaveTypeEnum,
  year: z.coerce.number().int().min(2000).max(2100),
  entitled: z.coerce.number().min(0).optional(),
  carriedOver: z.coerce.number().min(0).optional(),
  adjustment: z.coerce.number().optional(),
  reason: z.string().max(500).optional(),
});

export type LeaveBalanceAdjustmentInput = z.infer<typeof leaveBalanceAdjustmentSchema>;

export const leaveFilterSchema = z.object({
  employeeId: z.string().optional(),
  leaveType: leaveTypeEnum.optional(),
  status: leaveStatusEnum.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type LeaveFilterInput = z.infer<typeof leaveFilterSchema>;
