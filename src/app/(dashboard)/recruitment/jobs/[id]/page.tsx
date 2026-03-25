"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Briefcase,
  MapPin,
  Clock,
  Users,
  Calendar,
  Pencil,
  Globe,
  XCircle,
  Trash2,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn, formatDate, formatCurrency } from "@/lib/utils";

interface Interviewer {
  userId: string;
  name: string;
  email: string;
  role?: string;
}

interface Interview {
  id: string;
  scheduledAt: string;
  duration: number;
  type: string;
  status: string;
  location: string | null;
  meetingLink: string | null;
  interviewers: Interviewer[] | null;
}

interface ApplicationCandidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  aiScore: number | null;
}

interface Application {
  id: string;
  stage: string;
  appliedAt: string;
  aiScore: number | null;
  candidate: ApplicationCandidate;
  interviews: Interview[];
}

interface Job {
  id: string;
  title: string;
  slug: string;
  description: string;
  requirements: string[] | null;
  benefits: string[] | null;
  location: string | null;
  workMode: string;
  experienceLevel: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  showSalary: boolean;
  positions: number;
  status: string;
  publishedAt: string | null;
  closingDate: string | null;
  createdAt: string;
  department: { id: string; name: string };
  applications: Application[];
  _count: { applications: number };
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "success" | "warning" | "outline" }> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  PENDING_APPROVAL: { label: "Pending Approval", variant: "warning" },
  APPROVED: { label: "Approved", variant: "default" },
  PUBLISHED: { label: "Published", variant: "success" },
  CLOSED: { label: "Closed", variant: "destructive" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
};

const stageConfig: Record<string, { label: string; color: string }> = {
  NEW: { label: "New", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  SCREENED: { label: "Screened", color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
  INTERVIEW: { label: "Interview", color: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
  OFFER: { label: "Offer", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  HIRED: { label: "Hired", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  REJECTED: { label: "Rejected", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  WITHDRAWN: { label: "Withdrawn", color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200" },
};

const workModeLabels: Record<string, string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ON_SITE: "On-site",
};

const experienceLabels: Record<string, string> = {
  ENTRY: "Entry Level",
  MID: "Mid Level",
  SENIOR: "Senior Level",
  LEAD: "Lead / Principal",
  EXECUTIVE: "Executive",
};

async function fetchJob(id: string): Promise<Job> {
  const res = await fetch(`/api/jobs/${id}`);
  if (!res.ok) throw new Error("Failed to fetch job");
  return res.json();
}

async function updateJobStatus(id: string, status: string): Promise<Job> {
  const res = await fetch(`/api/jobs/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update job");
  return res.json();
}

async function deleteJob(id: string): Promise<void> {
  const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete job");
}

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const jobId = params.id as string;
  const [activeTab, setActiveTab] = useState<"details" | "applications" | "interviews">("details");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: job, isLoading, error } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => fetchJob(jobId),
    enabled: !!jobId,
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => updateJobStatus(jobId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteJob(jobId),
    onSuccess: () => {
      router.push("/recruitment/jobs");
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded-lg" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild>
          <Link href="/recruitment/jobs">
            <ArrowLeft className="h-4 w-4" />
            Back to Jobs
          </Link>
        </Button>
        <Card className="border-destructive">
          <CardContent className="py-12 text-center">
            <p className="text-destructive font-medium">Failed to load job details</p>
            <p className="text-sm text-muted-foreground mt-1">The job may have been deleted or you may not have access.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const status = statusConfig[job.status] ?? { label: job.status, variant: "outline" as const };
  const applications = job.applications ?? [];

  const stageCounts: Record<string, number> = {};
  for (const app of applications) {
    stageCounts[app.stage] = (stageCounts[app.stage] ?? 0) + 1;
  }

  const allInterviews = applications.flatMap((app) =>
    (app.interviews ?? []).map((iv) => ({
      ...iv,
      candidateName: `${app.candidate.firstName} ${app.candidate.lastName}`,
      applicationId: app.id,
    }))
  );

  const tabs = [
    { key: "details" as const, label: "Details" },
    { key: "applications" as const, label: `Applications (${applications.length})` },
    { key: "interviews" as const, label: `Interviews (${allInterviews.length})` },
  ];

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/recruitment/jobs">
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </Link>
      </Button>

      {/* Job Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                <CardTitle className="text-2xl">{job.title}</CardTitle>
                <Badge variant={status.variant}>{status.label}</Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-4 w-4" />
                  {job.department.name}
                </span>
                {job.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {job.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {workModeLabels[job.workMode] ?? job.workMode}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {job.positions} position{job.positions !== 1 ? "s" : ""}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  Posted {formatDate(job.createdAt)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/recruitment/jobs/${job.id}?edit=true`}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Link>
              </Button>
              {(job.status === "APPROVED" || job.status === "DRAFT") && (
                <Button
                  size="sm"
                  onClick={() => statusMutation.mutate("PUBLISHED")}
                  disabled={statusMutation.isPending}
                >
                  <Globe className="h-4 w-4" />
                  Publish
                </Button>
              )}
              {job.status === "PUBLISHED" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => statusMutation.mutate("CLOSED")}
                  disabled={statusMutation.isPending}
                >
                  <XCircle className="h-4 w-4" />
                  Close
                </Button>
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            </div>
          </div>
        </CardHeader>

        {/* Application Stats */}
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(["NEW", "SCREENED", "INTERVIEW", "OFFER", "HIRED", "REJECTED"] as const).map(
              (stage) => {
                const config = stageConfig[stage];
                return (
                  <div
                    key={stage}
                    className="text-center rounded-lg border border-border p-3"
                  >
                    <p className="text-2xl font-bold">{stageCounts[stage] ?? 0}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{config.label}</p>
                  </div>
                );
              }
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="flex gap-4 -mb-px">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "pb-3 px-1 text-sm font-medium border-b-2 transition-colors",
                activeTab === tab.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content: Details */}
      {activeTab === "details" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Job Description</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap leading-relaxed text-muted-foreground">
                  {job.description}
                </div>
              </CardContent>
            </Card>

            {job.requirements && (job.requirements as string[]).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Requirements</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {(job.requirements as string[]).map((req, i) => (
                      <li key={i} className="flex items-start gap-2 text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        {req}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {job.benefits && (job.benefits as string[]).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Benefits</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {(job.benefits as string[]).map((ben, i) => (
                      <li key={i} className="flex items-start gap-2 text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                        {ben}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Job Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Experience</span>
                  <span className="font-medium">{experienceLabels[job.experienceLevel] ?? job.experienceLevel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Work Mode</span>
                  <span className="font-medium">{workModeLabels[job.workMode] ?? job.workMode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Positions</span>
                  <span className="font-medium">{job.positions}</span>
                </div>
                {job.showSalary && (job.salaryMin || job.salaryMax) && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Salary Range</span>
                    <span className="font-medium">
                      {job.salaryMin && job.salaryMax
                        ? `${formatCurrency(job.salaryMin)} - ${formatCurrency(job.salaryMax)}`
                        : job.salaryMin
                        ? `From ${formatCurrency(job.salaryMin)}`
                        : `Up to ${formatCurrency(job.salaryMax!)}`}
                    </span>
                  </div>
                )}
                {job.closingDate && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Closing Date</span>
                    <span className="font-medium">{formatDate(job.closingDate)}</span>
                  </div>
                )}
                {job.publishedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Published</span>
                    <span className="font-medium">{formatDate(job.publishedAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {job.status === "PUBLISHED" && (
              <Card>
                <CardContent className="pt-6">
                  <Button variant="outline" className="w-full" asChild>
                    <Link href={`/careers/${job.slug}`} target="_blank">
                      <ExternalLink className="h-4 w-4" />
                      View Public Listing
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Tab Content: Applications */}
      {activeTab === "applications" && (
        <div>
          {applications.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="h-10 w-10 mx-auto text-muted-foreground/50" />
                <h3 className="mt-3 font-semibold">No applications yet</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Applications will appear here once candidates apply.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">Candidate</th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden sm:table-cell">Email</th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">Stage</th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden md:table-cell">AI Score</th>
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">Applied</th>
                    <th className="text-right py-3 px-4 font-medium text-muted-foreground">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => {
                    const stage = stageConfig[app.stage] ?? { label: app.stage, color: "bg-gray-100 text-gray-800" };
                    return (
                      <tr key={app.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4 font-medium">
                          {app.candidate.firstName} {app.candidate.lastName}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">
                          {app.candidate.email}
                        </td>
                        <td className="py-3 px-4">
                          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", stage.color)}>
                            {stage.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell">
                          {app.aiScore != null ? (
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 text-amber-500" />
                              {app.aiScore.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">--</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">
                          {formatDate(app.appliedAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/recruitment/pipeline?applicationId=${app.id}`}>
                              View
                              <ChevronRight className="h-4 w-4" />
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Interviews */}
      {activeTab === "interviews" && (
        <div>
          {allInterviews.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="h-10 w-10 mx-auto text-muted-foreground/50" />
                <h3 className="mt-3 font-semibold">No interviews scheduled</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Interviews will appear here once they are scheduled for applicants.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {allInterviews.map((iv) => (
                <Card key={iv.id}>
                  <CardContent className="py-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-medium">{iv.candidateName}</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          <span>{formatDate(iv.scheduledAt)}</span>
                          <span>{iv.duration} min</span>
                          <span className="capitalize">{iv.type}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            iv.status === "SCHEDULED"
                              ? "default"
                              : iv.status === "COMPLETED"
                              ? "success"
                              : "destructive"
                          }
                        >
                          {iv.status}
                        </Badge>
                        {iv.meetingLink && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={iv.meetingLink} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-3.5 w-3.5" />
                              Join
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Job</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{job.title}&rdquo;? This action cannot be
              undone and will remove all associated applications.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Job"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
