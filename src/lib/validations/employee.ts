import { z } from "zod";

const genderEnum = z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]);
const maritalStatusEnum = z.enum(["SINGLE", "MARRIED", "DIVORCED", "WIDOWED", "SEPARATED"]);
const employmentStatusEnum = z.enum(["ACTIVE", "ON_LEAVE", "SUSPENDED", "TERMINATED", "RESIGNED", "RETIRED"]);
const employmentTypeEnum = z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "TEMPORARY"]);

export const createEmployeeSchema = z.object({
  // User account fields
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .optional(),

  // Basic information
  firstName: z
    .string()
    .min(1, "First name is required")
    .min(2, "First name must be at least 2 characters")
    .max(50, "First name must be at most 50 characters"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .min(2, "Last name must be at least 2 characters")
    .max(50, "Last name must be at most 50 characters"),
  middleName: z.string().max(50).optional().nullable(),
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: genderEnum.optional().nullable(),
  maritalStatus: maritalStatusEnum.optional().nullable(),
  nationality: z.string().max(100).optional().nullable(),
  stateOfOrigin: z.string().max(100).optional().nullable(),

  // Address
  address: z.string().max(255).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  country: z.string().max(100).default("Nigeria"),
  postalCode: z.string().max(20).optional().nullable(),

  // Contact
  personalEmail: z.string().email().optional().nullable(),
  workEmail: z.string().min(1, "Work email is required").email("Invalid work email"),
  phone: z
    .string()
    .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number")
    .optional()
    .nullable(),
  alternatePhone: z
    .string()
    .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number")
    .optional()
    .nullable(),

  // Emergency contact
  emergencyName: z.string().max(100).optional().nullable(),
  emergencyPhone: z
    .string()
    .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number")
    .optional()
    .nullable(),
  emergencyRelation: z.string().max(50).optional().nullable(),
  emergencyAddress: z.string().max(255).optional().nullable(),

  // Employment
  departmentId: z.string().min(1, "Department is required"),
  positionId: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
  employmentStatus: employmentStatusEnum.default("ACTIVE"),
  employmentType: employmentTypeEnum.default("FULL_TIME"),
  hireDate: z.coerce.date({ error: "Hire date is required" }),
  confirmationDate: z.coerce.date().optional().nullable(),
  terminationDate: z.coerce.date().optional().nullable(),
  terminationReason: z.string().max(500).optional().nullable(),
  probationEndDate: z.coerce.date().optional().nullable(),

  // Financial
  bankName: z.string().max(100).optional().nullable(),
  bankAccountNo: z.string().max(20).optional().nullable(),
  bankSortCode: z.string().max(20).optional().nullable(),
  taxId: z.string().max(50).optional().nullable(),
  pensionId: z.string().max(50).optional().nullable(),
  nhfId: z.string().max(50).optional().nullable(),
  nhisId: z.string().max(50).optional().nullable(),
  ninNumber: z.string().max(20).optional().nullable(),

  // Salary
  basicSalary: z.coerce.number().min(0, "Basic salary must be non-negative").default(0),
  housingAllowance: z.coerce.number().min(0).default(0),
  transportAllowance: z.coerce.number().min(0).default(0),
  medicalAllowance: z.coerce.number().min(0).default(0),
  otherAllowances: z
    .record(z.string(), z.number())
    .optional()
    .nullable(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ email: true, password: true })
  .partial();

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const employeeFilterSchema = z.object({
  search: z.string().optional(),
  departmentId: z.string().optional(),
  employmentStatus: employmentStatusEnum.optional(),
  employmentType: employmentTypeEnum.optional(),
  managerId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type EmployeeFilterInput = z.infer<typeof employeeFilterSchema>;
