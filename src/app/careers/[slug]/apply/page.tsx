"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  Upload,
  CheckCircle,
  Briefcase,
  Sparkles,
  User,
  FileText,
  Link2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface JobSummary {
  id: string;
  title: string;
  slug: string;
  department: { name: string };
  location: string | null;
  workMode: string;
}

interface ApplicationFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  coverLetter: string;
  linkedinUrl: string;
  portfolioUrl: string;
  resumeFile: File | null;
}

const defaultForm: ApplicationFormData = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  coverLetter: "",
  linkedinUrl: "",
  portfolioUrl: "",
  resumeFile: null,
};

async function fetchJobSummary(slug: string): Promise<{ job: JobSummary }> {
  const res = await fetch(`/api/careers/jobs/${slug}`);
  if (!res.ok) throw new Error("Failed to fetch job");
  return res.json();
}

async function submitApplication(
  jobId: string,
  data: FormData
): Promise<{ id: string }> {
  const res = await fetch(`/api/careers/jobs/${jobId}/apply`, {
    method: "POST",
    body: data,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Failed to submit application" }));
    throw new Error(error.message || "Failed to submit application");
  }
  return res.json();
}

export default function ApplicationFormPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [form, setForm] = useState<ApplicationFormData>(defaultForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);

  const { data: jobData, isLoading: jobLoading, error: jobError } = useQuery({
    queryKey: ["career-job-summary", slug],
    queryFn: () => fetchJobSummary(slug),
    enabled: !!slug,
  });

  const job = jobData?.job;

  const mutation = useMutation({
    mutationFn: (formData: FormData) => submitApplication(job!.id, formData),
    onSuccess: (data) => {
      setApplicationId(data.id);
      setSubmitted(true);
    },
  });

  function updateField<K extends keyof ApplicationFormData>(
    key: K,
    value: ApplicationFormData[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

    if (!form.firstName.trim()) newErrors.firstName = "First name is required";
    if (!form.lastName.trim()) newErrors.lastName = "Last name is required";
    if (!form.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = "Please enter a valid email address";
    }
    if (form.linkedinUrl && !/^https?:\/\//i.test(form.linkedinUrl)) {
      newErrors.linkedinUrl = "Please enter a valid URL";
    }
    if (form.portfolioUrl && !/^https?:\/\//i.test(form.portfolioUrl)) {
      newErrors.portfolioUrl = "Please enter a valid URL";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate() || !job) return;

    const formData = new FormData();
    formData.append("jobId", job.id);
    formData.append("firstName", form.firstName.trim());
    formData.append("lastName", form.lastName.trim());
    formData.append("email", form.email.trim().toLowerCase());
    if (form.phone.trim()) formData.append("phone", form.phone.trim());
    if (form.coverLetter.trim()) formData.append("coverLetter", form.coverLetter.trim());
    if (form.linkedinUrl.trim()) formData.append("linkedinUrl", form.linkedinUrl.trim());
    if (form.portfolioUrl.trim()) formData.append("portfolioUrl", form.portfolioUrl.trim());
    if (form.resumeFile) formData.append("resume", form.resumeFile);

    mutation.mutate(formData);
  }

  // Loading state
  if (jobLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Error state
  if (jobError || !job) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Briefcase className="h-14 w-14 mx-auto text-muted-foreground/30" />
          <h1 className="text-2xl font-bold">Job Not Found</h1>
          <p className="text-muted-foreground">This position may have been closed.</p>
          <Button asChild>
            <Link href="/careers">View All Positions</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Success state
  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border">
          <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">HRFlow</span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6 text-center">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 mb-6">
            <CheckCircle className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="text-3xl font-bold">Application Submitted!</h1>
          <p className="text-muted-foreground mt-3 text-lg max-w-md mx-auto">
            Thank you for applying to <span className="font-semibold text-foreground">{job.title}</span>.
            We will review your application and get back to you soon.
          </p>
          {applicationId && (
            <p className="text-sm text-muted-foreground mt-4">
              Reference: <span className="font-mono">{applicationId.slice(0, 8).toUpperCase()}</span>
            </p>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
            {applicationId && (
              <Button asChild>
                <Link href={`/candidate-portal/${applicationId}`}>
                  Track Your Application
                </Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link href="/careers">Browse More Positions</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border">
        <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <Link
              href={`/careers/${slug}`}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Job
            </Link>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">HRFlow</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {/* Job Summary */}
        <div className="mb-8">
          <p className="text-sm text-primary font-medium">{job.department.name}</p>
          <h1 className="text-2xl font-bold mt-1">Apply for {job.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Please fill in your details below. Fields marked with * are required.
          </p>
        </div>

        {/* Mutation Error */}
        {mutation.error && (
          <Card className="border-destructive mb-6">
            <CardContent className="py-4">
              <p className="text-sm text-destructive">{mutation.error.message}</p>
            </CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">
                    First Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="firstName"
                    placeholder="John"
                    value={form.firstName}
                    onChange={(e) => updateField("firstName", e.target.value)}
                    error={!!errors.firstName}
                  />
                  {errors.firstName && (
                    <p className="text-xs text-destructive">{errors.firstName}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">
                    Last Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    value={form.lastName}
                    onChange={(e) => updateField("lastName", e.target.value)}
                    error={!!errors.lastName}
                  />
                  {errors.lastName && (
                    <p className="text-xs text-destructive">{errors.lastName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="email">
                    Email Address <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="john.doe@example.com"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    error={!!errors.email}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">{errors.email}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+234 800 000 0000"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Resume & Cover Letter */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4" />
                Resume & Cover Letter
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="resume">Resume / CV</Label>
                <div
                  className={cn(
                    "relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-input p-6 transition-colors hover:border-primary/50 cursor-pointer",
                    form.resumeFile && "border-primary bg-primary/5"
                  )}
                  onClick={() => document.getElementById("resume")?.click()}
                >
                  <input
                    id="resume"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      updateField("resumeFile", file);
                    }}
                  />
                  {form.resumeFile ? (
                    <div className="text-center">
                      <FileText className="h-8 w-8 mx-auto text-primary mb-2" />
                      <p className="text-sm font-medium">{form.resumeFile.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {(form.resumeFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateField("resumeFile", null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm font-medium">Click to upload your resume</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        PDF, DOC, or DOCX (max 10MB)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="coverLetter">Cover Letter</Label>
                <textarea
                  id="coverLetter"
                  value={form.coverLetter}
                  onChange={(e) => updateField("coverLetter", e.target.value)}
                  placeholder="Tell us why you're interested in this role and what makes you a great fit..."
                  rows={6}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
                <p className="text-xs text-muted-foreground">
                  {form.coverLetter.length}/5000 characters
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Online Profiles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="h-4 w-4" />
                Online Profiles
              </CardTitle>
              <CardDescription>Optional but recommended</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="linkedinUrl">LinkedIn Profile</Label>
                <Input
                  id="linkedinUrl"
                  placeholder="https://linkedin.com/in/johndoe"
                  value={form.linkedinUrl}
                  onChange={(e) => updateField("linkedinUrl", e.target.value)}
                  error={!!errors.linkedinUrl}
                />
                {errors.linkedinUrl && (
                  <p className="text-xs text-destructive">{errors.linkedinUrl}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="portfolioUrl">Portfolio / Website</Label>
                <Input
                  id="portfolioUrl"
                  placeholder="https://johndoe.com"
                  value={form.portfolioUrl}
                  onChange={(e) => updateField("portfolioUrl", e.target.value)}
                  error={!!errors.portfolioUrl}
                />
                {errors.portfolioUrl && (
                  <p className="text-xs text-destructive">{errors.portfolioUrl}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <Button
              type="submit"
              size="lg"
              className="w-full sm:w-auto"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Application"
              )}
            </Button>
            <p className="text-xs text-muted-foreground text-center sm:text-left">
              By submitting, you agree to our privacy policy and consent to the
              processing of your personal data for recruitment purposes.
            </p>
          </div>
        </form>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 text-center text-sm text-muted-foreground">
          <p>
            Powered by{" "}
            <span className="font-semibold text-foreground">HRFlow</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
