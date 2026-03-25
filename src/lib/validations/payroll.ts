import { z } from "zod";

const payrollStatusEnum = z.enum([
  "DRAFT",
  "PROCESSING",
  "COMPLETED",
  "PAID",
  "CANCELLED",
]);

export const runPayrollSchema = z
  .object({
    period: z
      .string()
      .min(1, "Period is required")
      .regex(
        /^\d{4}-(0[1-9]|1[0-2])$/,
        "Period must be in YYYY-MM format"
      ),
    startDate: z.coerce.date({ error: "Start date is required" }),
    endDate: z.coerce.date({ error: "End date is required" }),
    payDate: z.coerce.date({ error: "Pay date is required" }),
    notes: z.string().max(1000).optional().nullable(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => data.payDate >= data.endDate, {
    message: "Pay date must be on or after end date",
    path: ["payDate"],
  });

export type RunPayrollInput = z.infer<typeof runPayrollSchema>;

export const payrollItemAdjustmentSchema = z.object({
  payrollItemId: z.string().min(1, "Payroll item ID is required"),
  basicSalary: z.coerce.number().min(0).optional(),
  housingAllowance: z.coerce.number().min(0).optional(),
  transportAllowance: z.coerce.number().min(0).optional(),
  medicalAllowance: z.coerce.number().min(0).optional(),
  otherAllowances: z.coerce.number().min(0).optional(),
  overtime: z.coerce.number().min(0).optional(),
  otherDeductions: z.coerce.number().min(0).optional(),
  loanDeduction: z.coerce.number().min(0).optional(),
  notes: z.string().max(500).optional(),
});

export type PayrollItemAdjustmentInput = z.infer<typeof payrollItemAdjustmentSchema>;

export const approvePayrollSchema = z.object({
  payrollRunId: z.string().min(1, "Payroll run ID is required"),
  action: z.enum(["approve", "reject", "cancel"]),
  notes: z.string().max(1000).optional(),
});

export type ApprovePayrollInput = z.infer<typeof approvePayrollSchema>;

export const payrollFilterSchema = z.object({
  period: z.string().optional(),
  status: payrollStatusEnum.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type PayrollFilterInput = z.infer<typeof payrollFilterSchema>;
