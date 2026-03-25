import { z } from "zod";

const workModeEnum = z.enum(["REMOTE", "HYBRID", "ON_SITE"]);
const experienceLevelEnum = z.enum(["ENTRY", "MID", "SENIOR", "LEAD", "EXECUTIVE"]);
const jobStatusEnum = z.enum(["DRAFT", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "CLOSED", "CANCELLED"]);
const applicationStageEnum = z.enum(["NEW", "SCREENED", "INTERVIEW", "OFFER", "HIRED", "REJECTED", "WITHDRAWN"]);
const interviewStatusEnum = z.enum(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"]);

// ========================
// Job Schemas
// ========================

const jobBaseSchema = z.object({
  title: z
    .string()
    .min(1, "Job title is required")
    .min(3, "Job title must be at least 3 characters")
    .max(200, "Job title must be at most 200 characters"),
  departmentId: z.string().min(1, "Department is required"),
  description: z
    .string()
    .min(1, "Job description is required")
    .min(50, "Job description must be at least 50 characters"),
  requirements: z
    .array(z.string().min(1))
    .min(1, "At least one requirement is needed")
    .optional()
    .nullable(),
  benefits: z
    .array(z.string().min(1))
    .optional()
    .nullable(),
  location: z.string().max(200).optional().nullable(),
  workMode: workModeEnum.default("ON_SITE"),
  experienceLevel: experienceLevelEnum.default("MID"),
  salaryMin: z.coerce.number().min(0, "Minimum salary must be non-negative").optional().nullable(),
  salaryMax: z.coerce.number().min(0, "Maximum salary must be non-negative").optional().nullable(),
  currency: z.string().max(3).default("NGN"),
  showSalary: z.boolean().default(false),
  positions: z.coerce.number().int().min(1, "At least 1 position is required").default(1),
  closingDate: z.coerce.date().optional().nullable(),
});

export const createJobSchema = jobBaseSchema.refine(
  (data) => {
    if (data.salaryMin != null && data.salaryMax != null) {
      return data.salaryMax >= data.salaryMin;
    }
    return true;
  },
  {
    message: "Maximum salary must be greater than or equal to minimum salary",
    path: ["salaryMax"],
  }
);

export type CreateJobInput = z.infer<typeof createJobSchema>;

export const updateJobSchema = jobBaseSchema.partial().extend({
  status: jobStatusEnum.optional(),
});

export type UpdateJobInput = z.infer<typeof updateJobSchema>;

export const jobFilterSchema = z.object({
  search: z.string().optional(),
  departmentId: z.string().optional(),
  workMode: workModeEnum.optional(),
  experienceLevel: experienceLevelEnum.optional(),
  status: jobStatusEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type JobFilterInput = z.infer<typeof jobFilterSchema>;

// ========================
// Application Schemas
// ========================

export const createApplicationSchema = z.object({
  jobId: z.string().min(1, "Job ID is required"),
  coverLetter: z
    .string()
    .max(5000, "Cover letter must be at most 5000 characters")
    .optional()
    .nullable(),
  resumeUrl: z.string().url("Invalid resume URL").optional().nullable(),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationStageSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  stage: applicationStageEnum,
  notes: z.string().max(2000).optional().nullable(),
  rejectionReason: z.string().max(1000).optional().nullable(),
});

export type UpdateApplicationStageInput = z.infer<typeof updateApplicationStageSchema>;

export const applicationFilterSchema = z.object({
  jobId: z.string().optional(),
  candidateId: z.string().optional(),
  stage: applicationStageEnum.optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default("appliedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ApplicationFilterInput = z.infer<typeof applicationFilterSchema>;

// ========================
// Interview Schemas
// ========================

export const scheduleInterviewSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  scheduledAt: z.coerce.date({ error: "Interview date/time is required" }),
  duration: z.coerce
    .number()
    .int()
    .min(15, "Duration must be at least 15 minutes")
    .max(480, "Duration must be at most 8 hours")
    .default(60),
  location: z.string().max(500).optional().nullable(),
  meetingLink: z.string().url("Invalid meeting link").optional().nullable(),
  interviewers: z
    .array(
      z.object({
        userId: z.string(),
        name: z.string(),
        email: z.string().email(),
        role: z.string().optional(),
      })
    )
    .min(1, "At least one interviewer is required"),
  type: z.string().min(1, "Interview type is required").default("technical"),
});

export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export const updateInterviewSchema = z.object({
  interviewId: z.string().min(1, "Interview ID is required"),
  scheduledAt: z.coerce.date().optional(),
  duration: z.coerce.number().int().min(15).max(480).optional(),
  location: z.string().max(500).optional().nullable(),
  meetingLink: z.string().url().optional().nullable(),
  interviewers: z
    .array(
      z.object({
        userId: z.string(),
        name: z.string(),
        email: z.string().email(),
        role: z.string().optional(),
      })
    )
    .optional(),
  type: z.string().optional(),
  status: interviewStatusEnum.optional(),
  feedback: z.string().max(5000).optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
});

export type UpdateInterviewInput = z.infer<typeof updateInterviewSchema>;

// ========================
// Offer Letter Schema
// ========================

export const createOfferLetterSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  salary: z.coerce.number().min(0, "Salary must be non-negative"),
  startDate: z.coerce.date({ error: "Start date is required" }),
  position: z.string().min(1, "Position is required"),
  department: z.string().min(1, "Department is required"),
  benefits: z.array(z.string()).optional().nullable(),
  terms: z.string().max(10000).optional().nullable(),
  expiresAt: z.coerce.date().optional().nullable(),
});

export type CreateOfferLetterInput = z.infer<typeof createOfferLetterSchema>;
