"use client";

import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  createEmployeeSchema,
  type CreateEmployeeInput,
} from "@/lib/validations/employee";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatCurrency } from "@/lib/utils";
import {
  User,
  Phone,
  Briefcase,
  DollarSign,
  FileText,
  Loader2,
  Upload,
  Check,
} from "lucide-react";

// ---- types ----

interface Department {
  id: string;
  name: string;
}

interface Position {
  id: string;
  title: string;
}

interface Manager {
  id: string;
  firstName: string;
  lastName: string;
}

interface EmployeeFormProps {
  defaultValues?: Partial<CreateEmployeeInput>;
  onSubmit: (data: CreateEmployeeInput) => Promise<void>;
  isEdit?: boolean;
}

// ---- tabs config ----

const TABS = [
  { id: "personal", label: "Personal Info", icon: User },
  { id: "contact", label: "Contact Details", icon: Phone },
  { id: "employment", label: "Employment", icon: Briefcase },
  { id: "salary", label: "Salary & Bank", icon: DollarSign },
  { id: "documents", label: "Documents", icon: FileText },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ---- select options ----

const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer Not to Say" },
];

const MARITAL_OPTIONS = [
  { value: "SINGLE", label: "Single" },
  { value: "MARRIED", label: "Married" },
  { value: "DIVORCED", label: "Divorced" },
  { value: "WIDOWED", label: "Widowed" },
  { value: "SEPARATED", label: "Separated" },
];

const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "FULL_TIME", label: "Full-Time" },
  { value: "PART_TIME", label: "Part-Time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERN", label: "Intern" },
  { value: "TEMPORARY", label: "Temporary" },
];

const NIGERIAN_STATES = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno",
  "Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo",
  "Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa",
  "Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba",
  "Yobe","Zamfara",
];

// ---- form field helpers ----

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

function Field({ label, error, required, children, className }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-sm font-medium">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ---- main form ----

export function EmployeeForm({
  defaultValues,
  onSubmit,
  isEdit = false,
}: EmployeeFormProps) {
  const [activeTab, setActiveTab] = useState<TabId>("personal");
  const [submitting, setSubmitting] = useState(false);
  const [documentFiles, setDocumentFiles] = useState<File[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    trigger,
  } = useForm<CreateEmployeeInput>({
    resolver: zodResolver(createEmployeeSchema) as any,
    defaultValues: {
      country: "Nigeria",
      employmentStatus: "ACTIVE",
      employmentType: "FULL_TIME",
      basicSalary: 0,
      housingAllowance: 0,
      transportAllowance: 0,
      medicalAllowance: 0,
      ...defaultValues,
    },
  });

  // Fetch dropdown data
  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["departments"],
    queryFn: async () => {
      const res = await fetch("/api/departments");
      if (!res.ok) throw new Error("Failed to fetch departments");
      const json = await res.json();
      return json.data ?? json;
    },
  });

  const { data: positions = [] } = useQuery<Position[]>({
    queryKey: ["positions"],
    queryFn: async () => {
      const res = await fetch("/api/positions");
      if (!res.ok) throw new Error("Failed to fetch positions");
      const json = await res.json();
      return json.data ?? json;
    },
  });

  const { data: managers = [] } = useQuery<Manager[]>({
    queryKey: ["managers"],
    queryFn: async () => {
      const res = await fetch("/api/employees?role=manager&pageSize=200");
      if (!res.ok) throw new Error("Failed to fetch managers");
      const json = await res.json();
      return json.data ?? json;
    },
  });

  const handleFormSubmit = async (data: CreateEmployeeInput) => {
    setSubmitting(true);
    try {
      await onSubmit(data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTabChange = useCallback(
    async (tab: TabId) => {
      // Validate current tab before switching
      const fieldsByTab: Record<TabId, (keyof CreateEmployeeInput)[]> = {
        personal: ["firstName", "lastName"],
        contact: [],
        employment: ["departmentId", "hireDate"],
        salary: [],
        documents: [],
      };

      if (!isEdit) {
        fieldsByTab.personal.push("email" as keyof CreateEmployeeInput);
        fieldsByTab.employment.push("workEmail" as keyof CreateEmployeeInput);
      }

      const fields = fieldsByTab[activeTab];
      if (fields.length > 0) {
        const valid = await trigger(fields);
        if (!valid) return;
      }
      setActiveTab(tab);
    },
    [activeTab, trigger, isEdit]
  );

  const handleNext = useCallback(() => {
    const currentIdx = TABS.findIndex((t) => t.id === activeTab);
    if (currentIdx < TABS.length - 1) {
      handleTabChange(TABS[currentIdx + 1].id);
    }
  }, [activeTab, handleTabChange]);

  const handlePrev = useCallback(() => {
    const currentIdx = TABS.findIndex((t) => t.id === activeTab);
    if (currentIdx > 0) {
      setActiveTab(TABS[currentIdx - 1].id);
    }
  }, [activeTab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setDocumentFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const removeFile = (index: number) => {
    setDocumentFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const currentTabIndex = TABS.findIndex((t) => t.id === activeTab);

  // Watch salary fields for live total
  const basicSalary = watch("basicSalary") ?? 0;
  const housingAllowance = watch("housingAllowance") ?? 0;
  const transportAllowance = watch("transportAllowance") ?? 0;
  const medicalAllowance = watch("medicalAllowance") ?? 0;
  const grossSalary =
    Number(basicSalary) +
    Number(housingAllowance) +
    Number(transportAllowance) +
    Number(medicalAllowance);

  return (
    <form onSubmit={handleSubmit(handleFormSubmit as any)} className="space-y-6">
      {/* Tab navigation */}
      <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isPast = idx < currentTabIndex;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium transition-colors min-w-[140px]",
                isActive
                  ? "bg-background text-foreground shadow-sm"
                  : isPast
                    ? "text-primary hover:bg-background/50"
                    : "text-muted-foreground hover:bg-background/50"
              )}
            >
              {isPast ? (
                <Check className="h-4 w-4 text-primary" />
              ) : (
                <Icon className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <Card>
        <CardHeader>
          <CardTitle>
            {TABS.find((t) => t.id === activeTab)?.label}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Personal Info */}
          {activeTab === "personal" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="First Name"
                required
                error={errors.firstName?.message}
              >
                <Input {...register("firstName")} error={!!errors.firstName} />
              </Field>
              <Field
                label="Last Name"
                required
                error={errors.lastName?.message}
              >
                <Input {...register("lastName")} error={!!errors.lastName} />
              </Field>
              <Field
                label="Middle Name"
                error={errors.middleName?.message}
              >
                <Input {...register("middleName")} />
              </Field>
              {!isEdit && (
                <Field
                  label="Email (Login)"
                  required
                  error={errors.email?.message}
                >
                  <Input
                    type="email"
                    {...register("email")}
                    error={!!errors.email}
                  />
                </Field>
              )}
              <Field
                label="Date of Birth"
                error={errors.dateOfBirth?.message}
              >
                <Input type="date" {...register("dateOfBirth")} />
              </Field>
              <Field label="Gender" error={errors.gender?.message}>
                <Select
                  value={watch("gender") ?? ""}
                  onValueChange={(v) =>
                    setValue("gender", v as CreateEmployeeInput["gender"])
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDER_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Marital Status"
                error={errors.maritalStatus?.message}
              >
                <Select
                  value={watch("maritalStatus") ?? ""}
                  onValueChange={(v) =>
                    setValue(
                      "maritalStatus",
                      v as CreateEmployeeInput["maritalStatus"]
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {MARITAL_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Nationality"
                error={errors.nationality?.message}
              >
                <Input
                  {...register("nationality")}
                  defaultValue="Nigerian"
                />
              </Field>
              <Field
                label="State of Origin"
                error={errors.stateOfOrigin?.message}
              >
                <Select
                  value={watch("stateOfOrigin") ?? ""}
                  onValueChange={(v) => setValue("stateOfOrigin", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {NIGERIAN_STATES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          )}

          {/* Contact Details */}
          {activeTab === "contact" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Phone Number" error={errors.phone?.message}>
                  <Input
                    type="tel"
                    placeholder="+2348012345678"
                    {...register("phone")}
                    error={!!errors.phone}
                  />
                </Field>
                <Field
                  label="Alternate Phone"
                  error={errors.alternatePhone?.message}
                >
                  <Input
                    type="tel"
                    {...register("alternatePhone")}
                    error={!!errors.alternatePhone}
                  />
                </Field>
                <Field
                  label="Personal Email"
                  error={errors.personalEmail?.message}
                >
                  <Input
                    type="email"
                    {...register("personalEmail")}
                    error={!!errors.personalEmail}
                  />
                </Field>
              </div>

              <div className="border-t pt-4">
                <h3 className="mb-4 text-sm font-semibold text-muted-foreground">
                  Address
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field
                    label="Street Address"
                    error={errors.address?.message}
                    className="sm:col-span-2 lg:col-span-3"
                  >
                    <Input {...register("address")} />
                  </Field>
                  <Field label="City" error={errors.city?.message}>
                    <Input {...register("city")} />
                  </Field>
                  <Field label="State" error={errors.state?.message}>
                    <Input {...register("state")} />
                  </Field>
                  <Field label="Country" error={errors.country?.message}>
                    <Input {...register("country")} />
                  </Field>
                  <Field
                    label="Postal Code"
                    error={errors.postalCode?.message}
                  >
                    <Input {...register("postalCode")} />
                  </Field>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="mb-4 text-sm font-semibold text-muted-foreground">
                  Emergency Contact
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field
                    label="Contact Name"
                    error={errors.emergencyName?.message}
                  >
                    <Input {...register("emergencyName")} />
                  </Field>
                  <Field
                    label="Contact Phone"
                    error={errors.emergencyPhone?.message}
                  >
                    <Input
                      type="tel"
                      {...register("emergencyPhone")}
                      error={!!errors.emergencyPhone}
                    />
                  </Field>
                  <Field
                    label="Relationship"
                    error={errors.emergencyRelation?.message}
                  >
                    <Input
                      placeholder="e.g. Spouse, Parent, Sibling"
                      {...register("emergencyRelation")}
                    />
                  </Field>
                </div>
              </div>
            </div>
          )}

          {/* Employment Details */}
          {activeTab === "employment" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Department"
                required
                error={errors.departmentId?.message}
              >
                <Select
                  value={watch("departmentId") ?? ""}
                  onValueChange={(v) => setValue("departmentId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Position"
                error={errors.positionId?.message}
              >
                <Select
                  value={watch("positionId") ?? ""}
                  onValueChange={(v) => setValue("positionId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    {positions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Reporting Manager"
                error={errors.managerId?.message}
              >
                <Select
                  value={watch("managerId") ?? ""}
                  onValueChange={(v) => setValue("managerId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select manager" />
                  </SelectTrigger>
                  <SelectContent>
                    {managers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.firstName} {m.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Employment Type"
                error={errors.employmentType?.message}
              >
                <Select
                  value={watch("employmentType") ?? "FULL_TIME"}
                  onValueChange={(v) =>
                    setValue(
                      "employmentType",
                      v as CreateEmployeeInput["employmentType"]
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Hire Date"
                required
                error={errors.hireDate?.message}
              >
                <Input type="date" {...register("hireDate")} error={!!errors.hireDate} />
              </Field>
              <Field
                label="Probation End Date"
                error={errors.probationEndDate?.message}
              >
                <Input type="date" {...register("probationEndDate")} />
              </Field>
              <Field
                label="Work Email"
                required={!isEdit}
                error={errors.workEmail?.message}
              >
                <Input
                  type="email"
                  {...register("workEmail")}
                  error={!!errors.workEmail}
                />
              </Field>
            </div>
          )}

          {/* Salary & Bank */}
          {activeTab === "salary" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field
                  label="Basic Salary"
                  error={errors.basicSalary?.message}
                >
                  <Input
                    type="number"
                    step="0.01"
                    {...register("basicSalary")}
                    error={!!errors.basicSalary}
                  />
                </Field>
                <Field
                  label="Housing Allowance"
                  error={errors.housingAllowance?.message}
                >
                  <Input
                    type="number"
                    step="0.01"
                    {...register("housingAllowance")}
                  />
                </Field>
                <Field
                  label="Transport Allowance"
                  error={errors.transportAllowance?.message}
                >
                  <Input
                    type="number"
                    step="0.01"
                    {...register("transportAllowance")}
                  />
                </Field>
                <Field
                  label="Medical Allowance"
                  error={errors.medicalAllowance?.message}
                >
                  <Input
                    type="number"
                    step="0.01"
                    {...register("medicalAllowance")}
                  />
                </Field>
                <div className="flex items-end sm:col-span-2">
                  <div className="rounded-lg border bg-muted/30 px-4 py-3 w-full">
                    <p className="text-sm text-muted-foreground">
                      Gross Monthly Salary
                    </p>
                    <p className="text-xl font-bold text-primary">
                      {formatCurrency(grossSalary)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="mb-4 text-sm font-semibold text-muted-foreground">
                  Bank Details
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field
                    label="Bank Name"
                    error={errors.bankName?.message}
                  >
                    <Input {...register("bankName")} />
                  </Field>
                  <Field
                    label="Account Number"
                    error={errors.bankAccountNo?.message}
                  >
                    <Input {...register("bankAccountNo")} />
                  </Field>
                  <Field
                    label="Sort Code"
                    error={errors.bankSortCode?.message}
                  >
                    <Input {...register("bankSortCode")} />
                  </Field>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="mb-4 text-sm font-semibold text-muted-foreground">
                  Statutory IDs
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Tax ID (TIN)" error={errors.taxId?.message}>
                    <Input {...register("taxId")} />
                  </Field>
                  <Field
                    label="Pension ID (RSA PIN)"
                    error={errors.pensionId?.message}
                  >
                    <Input {...register("pensionId")} />
                  </Field>
                  <Field label="NHF ID" error={errors.nhfId?.message}>
                    <Input {...register("nhfId")} />
                  </Field>
                  <Field
                    label="NIN Number"
                    error={errors.ninNumber?.message}
                  >
                    <Input {...register("ninNumber")} />
                  </Field>
                </div>
              </div>
            </div>
          )}

          {/* Documents */}
          {activeTab === "documents" && (
            <div className="space-y-6">
              <div
                className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/10 px-6 py-12 text-center transition-colors hover:border-muted-foreground/50"
              >
                <Upload className="mb-3 h-10 w-10 text-muted-foreground" />
                <p className="text-sm font-medium">
                  Drag and drop files, or click to browse
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload ID documents, signed contracts, and certificates (PDF,
                  JPG, PNG up to 10MB each)
                </p>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  onChange={handleFileChange}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  style={{ position: "relative" }}
                />
                <Button type="button" variant="outline" size="sm" className="mt-4" asChild>
                  <label className="cursor-pointer">
                    Browse Files
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </Button>
              </div>

              {documentFiles.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">
                    Selected Files ({documentFiles.length})
                  </h4>
                  {documentFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border px-4 py-2"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{file.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {(file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeFile(idx)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation buttons */}
      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={currentTabIndex === 0}
          onClick={handlePrev}
        >
          Previous
        </Button>
        <div className="flex items-center gap-2">
          {currentTabIndex < TABS.length - 1 ? (
            <Button type="button" onClick={handleNext}>
              Next
            </Button>
          ) : (
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Update Employee" : "Create Employee"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
