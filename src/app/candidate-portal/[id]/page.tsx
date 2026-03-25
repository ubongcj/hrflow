"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Circle,
  Briefcase,
  MapPin,
  Calendar,
  Clock,
  Upload,
  FileText,
  Video,
  ExternalLink,
  Download,
  ChevronRight,
  Sparkles,
  Building2,
  Loader2,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  X,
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
import { cn, formatDate, formatDateTime, formatCurrency } from "@/lib/utils";

interface CandidatePortalData {
  application: {
    id: string;
    stage: string;
    appliedAt: string;
    updatedAt: string;
    coverLetter: string | null;
    resumeUrl: string | null;
    rejectionReason: string | null;
  };
  job: {
    id: string;
    title: string;
    slug: string;
    location: string | null;
    workMode: string;
    department: { name: string };
  };
  candidate: {
    firstName: string;
    lastName: string;
    email: string;
  };
  interviews: {
    id: string;
    scheduledAt: string;
    duration: number;
    type: string;
    status: string;
    location: string | null;
    meetingLink: string | null;
  }[];
  documents: {
    id: string;
    name: string;
    url: string;
    type: string;
    createdAt: string;
  }[];
  offerLetter: {
    id: string;
    salary: number;
    startDate: string;
    position: string;
    department: string;
    benefits: string[] | null;
    terms: string | null;
    pdfUrl: string | null;
    sentAt: string | null;
    acceptedAt: string | null;
    rejectedAt: string | null;
    expiresAt: string | null;
  } | null;
  stageHistory: {
    stage: string;
    changedAt: string;
  }[];
}

const PIPELINE_STAGES = [
  { key: "NEW", label: "Applied", icon: Circle },
  { key: "SCREENED", label: "Screening", icon: Circle },
  { key: "INTERVIEW", label: "Interview", icon: Video },
  { key: "OFFER", label: "Offer", icon: FileText },
  { key: "HIRED", label: "Hired", icon: CheckCircle2 },
];

const workModeLabels: Record<string, string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ON_SITE: "On-site",
};

async function fetchPortalData(id: string): Promise<CandidatePortalData> {
  const res = await fetch(`/api/candidate-portal/${id}`);
  if (!res.ok) throw new Error("Failed to load application data");
  return res.json();
}

async function uploadDocument(applicationId: string, formData: FormData): Promise<void> {
  const res = await fetch(`/api/candidate-portal/${applicationId}/documents`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to upload document");
}

async function respondToOffer(
  applicationId: string,
  action: "accept" | "decline"
): Promise<void> {
  const res = await fetch(`/api/candidate-portal/${applicationId}/offer`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error(`Failed to ${action} offer`);
}

function PipelineTracker({ currentStage, isRejected }: { currentStage: string; isRejected: boolean }) {
  const currentIdx = PIPELINE_STAGES.findIndex((s) => s.key === currentStage);

  return (
    <div className="w-full">
      {/* Desktop Pipeline */}
      <div className="hidden sm:flex items-center justify-between relative">
        {/* Connector line */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-border" />
        <div
          className="absolute top-5 left-0 h-0.5 bg-primary transition-all duration-500"
          style={{
            width: isRejected
              ? `${((currentIdx >= 0 ? currentIdx : 0) / (PIPELINE_STAGES.length - 1)) * 100}%`
              : `${((currentIdx >= 0 ? currentIdx : 0) / (PIPELINE_STAGES.length - 1)) * 100}%`,
          }}
        />

        {PIPELINE_STAGES.map((stage, i) => {
          const isCompleted = currentIdx >= 0 && i < currentIdx;
          const isCurrent = i === currentIdx;
          const isPending = i > currentIdx;

          return (
            <div key={stage.key} className="relative flex flex-col items-center z-10">
              <div
                className={cn(
                  "flex items-center justify-center h-10 w-10 rounded-full border-2 transition-all duration-300",
                  isCompleted
                    ? "bg-primary border-primary text-primary-foreground"
                    : isCurrent
                    ? isRejected
                      ? "bg-destructive border-destructive text-white"
                      : "bg-primary border-primary text-primary-foreground ring-4 ring-primary/20"
                    : "bg-background border-border text-muted-foreground"
                )}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : isCurrent && isRejected ? (
                  <X className="h-5 w-5" />
                ) : (
                  <stage.icon className="h-5 w-5" />
                )}
              </div>
              <span
                className={cn(
                  "mt-2 text-xs font-medium",
                  isCompleted || isCurrent
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {isCurrent && isRejected ? "Rejected" : stage.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Mobile Pipeline */}
      <div className="sm:hidden space-y-3">
        {PIPELINE_STAGES.map((stage, i) => {
          const isCompleted = currentIdx >= 0 && i < currentIdx;
          const isCurrent = i === currentIdx;

          if (!isCompleted && !isCurrent) return null;

          return (
            <div key={stage.key} className="flex items-center gap-3">
              <div
                className={cn(
                  "flex items-center justify-center h-8 w-8 rounded-full border-2 shrink-0",
                  isCompleted
                    ? "bg-primary border-primary text-primary-foreground"
                    : isCurrent
                    ? isRejected
                      ? "bg-destructive border-destructive text-white"
                      : "bg-primary border-primary text-primary-foreground"
                    : "bg-background border-border"
                )}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isCurrent && isRejected ? (
                  <X className="h-4 w-4" />
                ) : (
                  <stage.icon className="h-4 w-4" />
                )}
              </div>
              <span className="text-sm font-medium">
                {isCurrent && isRejected ? "Rejected" : stage.label}
              </span>
              {isCurrent && (
                <Badge variant={isRejected ? "destructive" : "default"} className="ml-auto text-[10px]">
                  Current
                </Badge>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CandidatePortalPage() {
  const params = useParams();
  const queryClient = useQueryClient();
  const applicationId = params.id as string;
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["candidate-portal", applicationId],
    queryFn: () => fetchPortalData(applicationId),
    enabled: !!applicationId,
  });

  const uploadMutation = useMutation({
    mutationFn: (formData: FormData) => uploadDocument(applicationId, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidate-portal", applicationId] });
      setUploadFile(null);
    },
  });

  const offerMutation = useMutation({
    mutationFn: (action: "accept" | "decline") => respondToOffer(applicationId, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidate-portal", applicationId] });
    },
  });

  function handleUpload() {
    if (!uploadFile) return;
    const formData = new FormData();
    formData.append("document", uploadFile);
    formData.append("name", uploadFile.name);
    formData.append("type", "SUPPLEMENTARY");
    uploadMutation.mutate(formData);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4 px-4">
          <AlertCircle className="h-14 w-14 mx-auto text-muted-foreground/30" />
          <h1 className="text-2xl font-bold">Application Not Found</h1>
          <p className="text-muted-foreground max-w-md">
            We could not find this application. The link may be incorrect or the
            application may no longer exist.
          </p>
          <Button asChild>
            <Link href="/careers">Browse Open Positions</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { application, job, candidate, interviews, documents, offerLetter, stageHistory } = data;
  const isRejected = application.stage === "REJECTED";
  const isHired = application.stage === "HIRED";
  const upcomingInterviews = interviews.filter(
    (iv) => iv.status === "SCHEDULED" && new Date(iv.scheduledAt) > new Date()
  );
  const offerPending =
    offerLetter && !offerLetter.acceptedAt && !offerLetter.rejectedAt;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-gradient-to-r from-primary/5 to-background">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold">HRFlow</span>
            </div>
            <span className="text-sm text-muted-foreground">Candidate Portal</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-8">
        {/* Welcome */}
        <div>
          <h1 className="text-2xl font-bold">
            Hello, {candidate.firstName}!
          </h1>
          <p className="text-muted-foreground mt-1">
            Track the progress of your application below.
          </p>
        </div>

        {/* Job Info */}
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-semibold text-lg">{job.title}</h2>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {job.department.name}
                  </span>
                  {job.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" />
                    {workModeLabels[job.workMode] ?? job.workMode}
                  </span>
                </div>
              </div>
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Applied {formatDate(application.appliedAt)}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pipeline Tracker */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Application Status</CardTitle>
            <CardDescription>
              {isRejected
                ? "Unfortunately, your application was not selected for this position."
                : isHired
                ? "Congratulations! You have been hired."
                : "Your application is being processed."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PipelineTracker
              currentStage={application.stage}
              isRejected={isRejected}
            />
          </CardContent>
        </Card>

        {/* Rejection Notice */}
        {isRejected && application.rejectionReason && (
          <Card className="border-destructive/30">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-destructive">Feedback</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {application.rejectionReason}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Offer Letter */}
        {offerLetter && (
          <Card className={cn(offerPending && "border-primary/30 shadow-md")}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Offer Letter
                </CardTitle>
                {offerLetter.acceptedAt && (
                  <Badge variant="success">Accepted</Badge>
                )}
                {offerLetter.rejectedAt && (
                  <Badge variant="destructive">Declined</Badge>
                )}
                {offerPending && (
                  <Badge variant="warning">Action Required</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Position</p>
                  <p className="font-medium">{offerLetter.position}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Department</p>
                  <p className="font-medium">{offerLetter.department}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Salary</p>
                  <p className="font-medium">{formatCurrency(offerLetter.salary)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Start Date</p>
                  <p className="font-medium">{formatDate(offerLetter.startDate)}</p>
                </div>
              </div>

              {offerLetter.benefits && (offerLetter.benefits as string[]).length > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1.5">Benefits</p>
                  <ul className="space-y-1">
                    {(offerLetter.benefits as string[]).map((b, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {offerLetter.pdfUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={offerLetter.pdfUrl} target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4" />
                    Download Offer Letter
                  </a>
                </Button>
              )}

              {offerPending && (
                <div className="flex items-center gap-3 pt-3 border-t border-border">
                  <Button
                    onClick={() => offerMutation.mutate("accept")}
                    disabled={offerMutation.isPending}
                    className="flex-1"
                  >
                    <ThumbsUp className="h-4 w-4" />
                    Accept Offer
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => offerMutation.mutate("decline")}
                    disabled={offerMutation.isPending}
                    className="flex-1"
                  >
                    <ThumbsDown className="h-4 w-4" />
                    Decline
                  </Button>
                </div>
              )}

              {offerLetter.expiresAt && offerPending && (
                <p className="text-xs text-muted-foreground text-center">
                  This offer expires on {formatDate(offerLetter.expiresAt)}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Upcoming Interviews */}
        {upcomingInterviews.length > 0 && (
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Video className="h-4 w-4 text-primary" />
                Upcoming Interviews
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingInterviews.map((iv) => (
                <div
                  key={iv.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-border p-4"
                >
                  <div className="space-y-1">
                    <p className="font-medium capitalize">{iv.type} Interview</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateTime(iv.scheduledAt)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {iv.duration} minutes
                      </span>
                      {iv.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {iv.location}
                        </span>
                      )}
                    </div>
                  </div>
                  {iv.meetingLink && (
                    <Button size="sm" asChild>
                      <a href={iv.meetingLink} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" />
                        Join Meeting
                      </a>
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* All Interviews */}
        {interviews.length > 0 && upcomingInterviews.length !== interviews.length && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Interview History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {interviews
                  .filter((iv) => !upcomingInterviews.find((u) => u.id === iv.id))
                  .map((iv) => (
                    <div
                      key={iv.id}
                      className="flex items-center justify-between py-2 border-b border-border last:border-0"
                    >
                      <div>
                        <p className="text-sm font-medium capitalize">{iv.type} Interview</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(iv.scheduledAt)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          iv.status === "COMPLETED"
                            ? "success"
                            : iv.status === "CANCELLED"
                            ? "destructive"
                            : iv.status === "NO_SHOW"
                            ? "warning"
                            : "default"
                        }
                        className="text-[10px]"
                      >
                        {iv.status}
                      </Badge>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documents</CardTitle>
            <CardDescription>
              Upload additional documents to support your application
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Existing Documents */}
            {documents.length > 0 && (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between py-2 px-3 rounded-lg border border-border"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{doc.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(doc.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <a href={doc.url} target="_blank" rel="noopener noreferrer">
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload */}
            {!isRejected && (
              <div className="space-y-3">
                <div
                  className={cn(
                    "flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-input p-6 transition-colors hover:border-primary/50 cursor-pointer",
                    uploadFile && "border-primary bg-primary/5"
                  )}
                  onClick={() => document.getElementById("doc-upload")?.click()}
                >
                  <input
                    id="doc-upload"
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  />
                  {uploadFile ? (
                    <div className="text-center">
                      <FileText className="h-6 w-6 mx-auto text-primary mb-1" />
                      <p className="text-sm font-medium">{uploadFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(uploadFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="h-6 w-6 mx-auto text-muted-foreground/50 mb-1" />
                      <p className="text-sm">Click to upload a document</p>
                      <p className="text-xs text-muted-foreground">
                        PDF, DOC, DOCX, JPG, PNG (max 10MB)
                      </p>
                    </div>
                  )}
                </div>

                {uploadFile && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleUpload}
                      disabled={uploadMutation.isPending}
                    >
                      {uploadMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4" />
                          Upload
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUploadFile(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Application Timeline */}
        {stageHistory.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative pl-6 space-y-4">
                <div className="absolute left-2 top-1 bottom-1 w-px bg-border" />
                {stageHistory.map((entry, i) => (
                  <div key={i} className="relative">
                    <div className="absolute -left-[14px] top-1 h-3 w-3 rounded-full bg-primary border-2 border-background" />
                    <div>
                      <p className="text-sm font-medium">
                        {entry.stage === "NEW"
                          ? "Application submitted"
                          : `Moved to ${entry.stage.charAt(0) + entry.stage.slice(1).toLowerCase()}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(entry.changedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-muted-foreground">
          <p>
            Powered by <span className="font-semibold text-foreground">HRFlow</span>
          </p>
          <Link
            href="/careers"
            className="text-primary hover:underline inline-flex items-center gap-1"
          >
            Browse more positions
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
