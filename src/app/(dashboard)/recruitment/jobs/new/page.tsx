"use client";

import { useState, useCallback, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Send,
  Eye,
  X,
  Plus,
  Briefcase,
  MapPin,
  DollarSign,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";

interface Department {
  id: string;
  name: string;
}

interface JobFormData {
  title: string;
  departmentId: string;
  description: string;
  location: string;
  workMode: string;
  experienceLevel: string;
  salaryMin: string;
  salaryMax: string;
  showSalary: boolean;
  positions: string;
  requirements: string[];
  benefits: string[];
  closingDate: string;
}

const defaultFormData: JobFormData = {
  title: "",
  departmentId: "",
  description: "",
  location: "",
  workMode: "ON_SITE",
  experienceLevel: "MID",
  salaryMin: "",
  salaryMax: "",
  showSalary: false,
  positions: "1",
  requirements: [],
  benefits: [],
  closingDate: "",
};

const workModeOptions = [
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "ON_SITE", label: "On-site" },
];

const experienceLevelOptions = [
  { value: "ENTRY", label: "Entry Level" },
  { value: "MID", label: "Mid Level" },
  { value: "SENIOR", label: "Senior Level" },
  { value: "LEAD", label: "Lead / Principal" },
  { value: "EXECUTIVE", label: "Executive" },
];

async function fetchDepartments(): Promise<Department[]> {
  const res = await fetch("/api/departments");
  if (!res.ok) throw new Error("Failed to fetch departments");
  return res.json();
}

async function createJob(data: Record<string, unknown>): Promise<{ id: string }> {
  const res = await fetch("/api/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Failed to create job" }));
    throw new Error(error.message || "Failed to create job");
  }
  return res.json();
}

function TagInput({
  tags,
  onAdd,
  onRemove,
  placeholder,
}: {
  tags: string[];
  onAdd: (tag: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
}) {
  const [input, setInput] = useState("");

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && input.trim()) {
      e.preventDefault();
      onAdd(input.trim());
      setInput("");
    }
    if (e.key === "Backspace" && !input && tags.length > 0) {
      onRemove(tags.length - 1);
    }
  }

  function handleAdd() {
    if (input.trim()) {
      onAdd(input.trim());
      setInput("");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag, i) => (
          <Badge key={i} variant="secondary" className="gap-1 pr-1">
            {tag}
            <button
              type="button"
              onClick={() => onRemove(i)}
              className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
    </div>
  );
}

export default function CreateJobPage() {
  const router = useRouter();
  const [form, setForm] = useState<JobFormData>(defaultFormData);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(false);

  const { data: departments } = useQuery({
    queryKey: ["departments"],
    queryFn: fetchDepartments,
  });

  const mutation = useMutation({
    mutationFn: createJob,
    onSuccess: (data) => {
      router.push(`/recruitment/jobs/${data.id}`);
    },
  });

  const updateField = useCallback(
    <K extends keyof JobFormData>(key: K, value: JobFormData[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    []
  );

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!form.title.trim() || form.title.length < 3) {
      newErrors.title = "Job title must be at least 3 characters";
    }
    if (!form.departmentId) {
      newErrors.departmentId = "Please select a department";
    }
    if (!form.description.trim() || form.description.length < 50) {
      newErrors.description = "Description must be at least 50 characters";
    }
    if (form.salaryMin && form.salaryMax) {
      if (Number(form.salaryMax) < Number(form.salaryMin)) {
        newErrors.salaryMax = "Maximum salary must be greater than minimum";
      }
    }
    if (form.positions && Number(form.positions) < 1) {
      newErrors.positions = "At least 1 position is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function buildPayload(status: "DRAFT" | "PENDING_APPROVAL") {
    return {
      title: form.title.trim(),
      departmentId: form.departmentId,
      description: form.description.trim(),
      location: form.location.trim() || null,
      workMode: form.workMode,
      experienceLevel: form.experienceLevel,
      salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
      salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
      showSalary: form.showSalary,
      positions: Number(form.positions) || 1,
      requirements: form.requirements.length > 0 ? form.requirements : null,
      benefits: form.benefits.length > 0 ? form.benefits : null,
      closingDate: form.closingDate || null,
      status,
    };
  }

  function handleSaveDraft() {
    if (!validate()) return;
    mutation.mutate(buildPayload("DRAFT"));
  }

  function handleSubmit() {
    if (!validate()) return;
    mutation.mutate(buildPayload("PENDING_APPROVAL"));
  }

  const selectedDepartment = departments?.find((d) => d.id === form.departmentId);

  if (showPreview) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setShowPreview(false)}>
            <ArrowLeft className="h-4 w-4" />
            Back to Editor
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleSaveDraft} disabled={mutation.isPending}>
              <Save className="h-4 w-4" />
              Save as Draft
            </Button>
            <Button onClick={handleSubmit} disabled={mutation.isPending}>
              <Send className="h-4 w-4" />
              Submit for Approval
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-2xl">{form.title || "Untitled Position"}</CardTitle>
                <CardDescription className="mt-2 flex flex-wrap gap-3">
                  {selectedDepartment && (
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-4 w-4" />
                      {selectedDepartment.name}
                    </span>
                  )}
                  {form.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {form.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {workModeOptions.find((o) => o.value === form.workMode)?.label}
                  </span>
                </CardDescription>
              </div>
              <Badge variant="secondary">Preview</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {form.showSalary && (form.salaryMin || form.salaryMax) && (
              <div className="flex items-center gap-2 text-lg font-semibold">
                <DollarSign className="h-5 w-5 text-primary" />
                {form.salaryMin && form.salaryMax
                  ? `${formatCurrency(Number(form.salaryMin))} - ${formatCurrency(Number(form.salaryMax))}`
                  : form.salaryMin
                  ? `From ${formatCurrency(Number(form.salaryMin))}`
                  : `Up to ${formatCurrency(Number(form.salaryMax))}`}
              </div>
            )}

            <div>
              <h3 className="font-semibold mb-2">About this Role</h3>
              <div className="text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {form.description || "No description provided."}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="outline">
                {experienceLevelOptions.find((o) => o.value === form.experienceLevel)?.label}
              </Badge>
              <Badge variant="outline">
                {form.positions} position{Number(form.positions) !== 1 ? "s" : ""}
              </Badge>
              {form.closingDate && (
                <Badge variant="outline">Closes: {form.closingDate}</Badge>
              )}
            </div>

            {form.requirements.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Requirements</h3>
                <ul className="space-y-1.5">
                  {form.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2 text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {form.benefits.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Benefits</h3>
                <ul className="space-y-1.5">
                  {form.benefits.map((ben, i) => (
                    <li key={i} className="flex items-start gap-2 text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                      {ben}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/recruitment/jobs">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Post New Job</h1>
          <p className="text-muted-foreground">Create a new job listing for your organization</p>
        </div>
      </div>

      {/* Mutation Error */}
      {mutation.error && (
        <Card className="border-destructive">
          <CardContent className="py-4">
            <p className="text-sm text-destructive">{mutation.error.message}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Info */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Core details about the position</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">
                  Job Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="title"
                  placeholder="e.g. Senior Software Engineer"
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  error={!!errors.title}
                />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="departmentId">
                    Department <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="departmentId"
                    value={form.departmentId}
                    onChange={(e) => updateField("departmentId", e.target.value)}
                    className={cn(
                      "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      errors.departmentId && "border-destructive focus-visible:ring-destructive"
                    )}
                  >
                    <option value="">Select department</option>
                    {departments?.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                  {errors.departmentId && (
                    <p className="text-xs text-destructive">{errors.departmentId}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    placeholder="e.g. Lagos, Nigeria"
                    value={form.location}
                    onChange={(e) => updateField("location", e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="workMode">Work Mode</Label>
                  <select
                    id="workMode"
                    value={form.workMode}
                    onChange={(e) => updateField("workMode", e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {workModeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="experienceLevel">Experience Level</Label>
                  <select
                    id="experienceLevel"
                    value={form.experienceLevel}
                    onChange={(e) => updateField("experienceLevel", e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {experienceLevelOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">
                  Job Description <span className="text-destructive">*</span>
                </Label>
                <textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Provide a detailed description of the role, responsibilities, and expectations..."
                  rows={8}
                  className={cn(
                    "flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y",
                    errors.description && "border-destructive focus-visible:ring-destructive"
                  )}
                />
                <div className="flex items-center justify-between">
                  {errors.description ? (
                    <p className="text-xs text-destructive">{errors.description}</p>
                  ) : (
                    <span />
                  )}
                  <p className="text-xs text-muted-foreground">
                    {form.description.length} characters
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  You can use line breaks to format paragraphs. Use **text** for bold, *text* for italic.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Requirements & Benefits */}
          <Card>
            <CardHeader>
              <CardTitle>Requirements & Benefits</CardTitle>
              <CardDescription>
                Add requirements and perks for this position
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Requirements</Label>
                <TagInput
                  tags={form.requirements}
                  onAdd={(tag) =>
                    updateField("requirements", [...form.requirements, tag])
                  }
                  onRemove={(i) =>
                    updateField(
                      "requirements",
                      form.requirements.filter((_, idx) => idx !== i)
                    )
                  }
                  placeholder="Type a requirement and press Enter..."
                />
              </div>

              <div className="space-y-2">
                <Label>Benefits</Label>
                <TagInput
                  tags={form.benefits}
                  onAdd={(tag) =>
                    updateField("benefits", [...form.benefits, tag])
                  }
                  onRemove={(i) =>
                    updateField(
                      "benefits",
                      form.benefits.filter((_, idx) => idx !== i)
                    )
                  }
                  placeholder="Type a benefit and press Enter..."
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Salary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Compensation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="salaryMin">Min Salary</Label>
                  <Input
                    id="salaryMin"
                    type="number"
                    placeholder="0"
                    value={form.salaryMin}
                    onChange={(e) => updateField("salaryMin", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salaryMax">Max Salary</Label>
                  <Input
                    id="salaryMax"
                    type="number"
                    placeholder="0"
                    value={form.salaryMax}
                    onChange={(e) => updateField("salaryMax", e.target.value)}
                    error={!!errors.salaryMax}
                  />
                  {errors.salaryMax && (
                    <p className="text-xs text-destructive">{errors.salaryMax}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.showSalary}
                  onClick={() => updateField("showSalary", !form.showSalary)}
                  className={cn(
                    "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    form.showSalary ? "bg-primary" : "bg-input"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform",
                      form.showSalary ? "translate-x-4" : "translate-x-0"
                    )}
                  />
                </button>
                <Label className="cursor-pointer" onClick={() => updateField("showSalary", !form.showSalary)}>
                  Show salary on listing
                </Label>
              </div>
            </CardContent>
          </Card>

          {/* Positions & Closing Date */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Additional Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="positions">Number of Positions</Label>
                <Input
                  id="positions"
                  type="number"
                  min="1"
                  value={form.positions}
                  onChange={(e) => updateField("positions", e.target.value)}
                  error={!!errors.positions}
                />
                {errors.positions && (
                  <p className="text-xs text-destructive">{errors.positions}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="closingDate">Closing Date</Label>
                <Input
                  id="closingDate"
                  type="date"
                  value={form.closingDate}
                  onChange={(e) => updateField("closingDate", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <Card>
            <CardContent className="pt-6 space-y-3">
              <Button
                className="w-full"
                variant="outline"
                onClick={() => setShowPreview(true)}
              >
                <Eye className="h-4 w-4" />
                Preview
              </Button>
              <Button
                className="w-full"
                variant="secondary"
                onClick={handleSaveDraft}
                disabled={mutation.isPending}
              >
                <Save className="h-4 w-4" />
                {mutation.isPending ? "Saving..." : "Save as Draft"}
              </Button>
              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={mutation.isPending}
              >
                <Send className="h-4 w-4" />
                {mutation.isPending ? "Submitting..." : "Submit for Approval"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
