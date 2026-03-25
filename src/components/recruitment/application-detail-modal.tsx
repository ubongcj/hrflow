"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Mail,
  Phone,
  FileText,
  ExternalLink,
  Calendar,
  Clock,
  ChevronRight,
  Star,
  MessageSquare,
  Link2,
  ArrowRight,
  XCircle,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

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
  feedback: string | null;
  rating: number | null;
  interviewers: Interviewer[] | null;
}

interface StageHistory {
  stage: string;
  changedAt: string;
  notes?: string;
}

interface ApplicationDetail {
  id: string;
  stage: string;
  coverLetter: string | null;
  resumeUrl: string | null;
  aiScore: number | null;
  aiNotes: string | null;
  notes: string | null;
  rejectionReason: string | null;
  appliedAt: string;
  updatedAt: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    resumeUrl: string | null;
    linkedinUrl: string | null;
    portfolioUrl: string | null;
    aiScore: number | null;
  };
  job: {
    id: string;
    title: string;
    department: { name: string };
  };
  interviews: Interview[];
  stageHistory?: StageHistory[];
  offerLetter?: {
    id: string;
    salary: number;
    startDate: string;
    position: string;
    acceptedAt: string | null;
    rejectedAt: string | null;
  } | null;
}

interface ApplicationDetailModalProps {
  applicationId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STAGE_ORDER = ["NEW", "SCREENED", "INTERVIEW", "OFFER", "HIRED"];

const stageConfig: Record<string, { label: string; color: string }> = {
  NEW: { label: "New", color: "bg-blue-500" },
  SCREENED: { label: "Screened", color: "bg-purple-500" },
  INTERVIEW: { label: "Interview", color: "bg-amber-500" },
  OFFER: { label: "Offer", color: "bg-emerald-500" },
  HIRED: { label: "Hired", color: "bg-green-500" },
  REJECTED: { label: "Rejected", color: "bg-red-500" },
  WITHDRAWN: { label: "Withdrawn", color: "bg-gray-500" },
};

async function fetchApplicationDetail(id: string): Promise<ApplicationDetail> {
  const res = await fetch(`/api/applications/${id}`);
  if (!res.ok) throw new Error("Failed to fetch application");
  return res.json();
}

async function updateApplication(
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  const res = await fetch(`/api/applications/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update application");
}

async function scheduleInterview(data: Record<string, unknown>): Promise<void> {
  const res = await fetch("/api/interviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to schedule interview");
}

export function ApplicationDetailModal({
  applicationId,
  open,
  onOpenChange,
}: ApplicationDetailModalProps) {
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<"info" | "timeline" | "interviews" | "notes">("info");
  const [notesInput, setNotesInput] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [interviewForm, setInterviewForm] = useState({
    scheduledAt: "",
    duration: "60",
    type: "technical",
    meetingLink: "",
    location: "",
  });

  const { data: application, isLoading } = useQuery({
    queryKey: ["application-detail", applicationId],
    queryFn: () => fetchApplicationDetail(applicationId!),
    enabled: !!applicationId && open,
  });

  const stageMutation = useMutation({
    mutationFn: ({ stage, notes, rejectionReason }: { stage: string; notes?: string; rejectionReason?: string }) =>
      updateApplication(applicationId!, { stage, notes, rejectionReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["application-detail", applicationId] });
      queryClient.invalidateQueries({ queryKey: ["pipeline-applications"] });
      setShowRejectForm(false);
      setRejectReason("");
    },
  });

  const notesMutation = useMutation({
    mutationFn: (notes: string) => updateApplication(applicationId!, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["application-detail", applicationId] });
      setNotesInput("");
    },
  });

  const interviewMutation = useMutation({
    mutationFn: () =>
      scheduleInterview({
        applicationId,
        scheduledAt: interviewForm.scheduledAt,
        duration: Number(interviewForm.duration),
        type: interviewForm.type,
        meetingLink: interviewForm.meetingLink || null,
        location: interviewForm.location || null,
        interviewers: [],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["application-detail", applicationId] });
      setShowScheduleForm(false);
      setInterviewForm({
        scheduledAt: "",
        duration: "60",
        type: "technical",
        meetingLink: "",
        location: "",
      });
    },
  });

  function getNextStage(current: string): string | null {
    const idx = STAGE_ORDER.indexOf(current);
    if (idx === -1 || idx >= STAGE_ORDER.length - 1) return null;
    return STAGE_ORDER[idx + 1];
  }

  const nextStage = application ? getNextStage(application.stage) : null;

  const sectionTabs = [
    { key: "info" as const, label: "Candidate Info" },
    { key: "timeline" as const, label: "Timeline" },
    { key: "interviews" as const, label: "Interviews" },
    { key: "notes" as const, label: "Notes" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {isLoading && (
          <div className="space-y-4 py-8">
            <div className="h-6 w-48 bg-muted animate-pulse rounded" />
            <div className="h-4 w-32 bg-muted animate-pulse rounded" />
            <div className="h-32 bg-muted animate-pulse rounded" />
          </div>
        )}

        {application && (
          <>
            <DialogHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <DialogTitle className="text-xl">
                    {application.candidate.firstName} {application.candidate.lastName}
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    {application.job.title} &middot; {application.job.department.name}
                  </DialogDescription>
                </div>
                <Badge
                  className={cn(
                    "shrink-0 text-white",
                    stageConfig[application.stage]?.color ?? "bg-gray-500"
                  )}
                >
                  {stageConfig[application.stage]?.label ?? application.stage}
                </Badge>
              </div>

              {/* AI Score */}
              {application.aiScore != null && (
                <div className="flex items-center gap-2 mt-2 text-sm">
                  <Star className="h-4 w-4 text-amber-500" />
                  <span className="font-medium">AI Score: {application.aiScore.toFixed(1)}/10</span>
                  {application.aiNotes && (
                    <span className="text-muted-foreground truncate">
                      &mdash; {application.aiNotes}
                    </span>
                  )}
                </div>
              )}
            </DialogHeader>

            {/* Stage Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
              {nextStage && application.stage !== "REJECTED" && application.stage !== "HIRED" && (
                <Button
                  size="sm"
                  onClick={() => stageMutation.mutate({ stage: nextStage })}
                  disabled={stageMutation.isPending}
                >
                  <ArrowRight className="h-4 w-4" />
                  Move to {stageConfig[nextStage]?.label ?? nextStage}
                </Button>
              )}
              {application.stage !== "REJECTED" && application.stage !== "HIRED" && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowRejectForm(!showRejectForm)}
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
              )}
            </div>

            {/* Reject Form */}
            {showRejectForm && (
              <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <Label>Rejection Reason</Label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide a reason for rejection..."
                  rows={3}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() =>
                      stageMutation.mutate({
                        stage: "REJECTED",
                        rejectionReason: rejectReason || undefined,
                      })
                    }
                    disabled={stageMutation.isPending}
                  >
                    Confirm Rejection
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowRejectForm(false);
                      setRejectReason("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Section Tabs */}
            <div className="flex gap-1 border-b border-border">
              {sectionTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveSection(tab.key)}
                  className={cn(
                    "px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                    activeSection === tab.key
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Section: Candidate Info */}
            {activeSection === "info" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <a
                      href={`mailto:${application.candidate.email}`}
                      className="text-primary hover:underline"
                    >
                      {application.candidate.email}
                    </a>
                  </div>
                  {application.candidate.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={`tel:${application.candidate.phone}`}
                        className="hover:underline"
                      >
                        {application.candidate.phone}
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(application.resumeUrl || application.candidate.resumeUrl) && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={application.resumeUrl ?? application.candidate.resumeUrl ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FileText className="h-4 w-4" />
                        Resume
                      </a>
                    </Button>
                  )}
                  {application.candidate.linkedinUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={application.candidate.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Link2 className="h-4 w-4" />
                        LinkedIn
                      </a>
                    </Button>
                  )}
                  {application.candidate.portfolioUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={application.candidate.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Portfolio
                      </a>
                    </Button>
                  )}
                </div>

                {application.coverLetter && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">Cover Letter</h4>
                    <div className="text-sm text-muted-foreground whitespace-pre-wrap rounded-lg border border-border p-3 max-h-40 overflow-y-auto">
                      {application.coverLetter}
                    </div>
                  </div>
                )}

                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Applied {formatDate(application.appliedAt)}
                </div>
              </div>
            )}

            {/* Section: Timeline */}
            {activeSection === "timeline" && (
              <div className="space-y-4">
                {application.stageHistory && application.stageHistory.length > 0 ? (
                  <div className="relative pl-6 space-y-4">
                    <div className="absolute left-2 top-1 bottom-1 w-px bg-border" />
                    {application.stageHistory.map((entry, i) => {
                      const config = stageConfig[entry.stage];
                      return (
                        <div key={i} className="relative">
                          <div
                            className={cn(
                              "absolute -left-[14px] top-1 h-3 w-3 rounded-full border-2 border-background",
                              config?.color ?? "bg-gray-400"
                            )}
                          />
                          <div>
                            <p className="text-sm font-medium">
                              {config?.label ?? entry.stage}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDateTime(entry.changedAt)}
                            </p>
                            {entry.notes && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {entry.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-4">
                    <div className="absolute left-2 top-1 bottom-1 w-px bg-border" />
                    <div className="relative">
                      <div className="absolute -left-[14px] top-1 h-3 w-3 rounded-full bg-blue-500 border-2 border-background" />
                      <div>
                        <p className="text-sm font-medium">Applied</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(application.appliedAt)}</p>
                      </div>
                    </div>
                    <div className="relative">
                      <div
                        className={cn(
                          "absolute -left-[14px] top-1 h-3 w-3 rounded-full border-2 border-background",
                          stageConfig[application.stage]?.color ?? "bg-gray-400"
                        )}
                      />
                      <div>
                        <p className="text-sm font-medium">
                          Current: {stageConfig[application.stage]?.label ?? application.stage}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(application.updatedAt)}</p>
                      </div>
                    </div>
                    {application.rejectionReason && (
                      <div className="text-sm text-muted-foreground bg-destructive/5 rounded-lg p-3 border border-destructive/20">
                        <p className="font-medium text-destructive text-xs mb-1">Rejection Reason</p>
                        {application.rejectionReason}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Section: Interviews */}
            {activeSection === "interviews" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">Scheduled Interviews</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowScheduleForm(!showScheduleForm)}
                  >
                    <Calendar className="h-4 w-4" />
                    Schedule New
                  </Button>
                </div>

                {showScheduleForm && (
                  <div className="space-y-3 rounded-lg border border-border p-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Date & Time</Label>
                        <Input
                          type="datetime-local"
                          value={interviewForm.scheduledAt}
                          onChange={(e) =>
                            setInterviewForm((prev) => ({
                              ...prev,
                              scheduledAt: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Duration (min)</Label>
                        <Input
                          type="number"
                          value={interviewForm.duration}
                          onChange={(e) =>
                            setInterviewForm((prev) => ({
                              ...prev,
                              duration: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Type</Label>
                        <select
                          value={interviewForm.type}
                          onChange={(e) =>
                            setInterviewForm((prev) => ({
                              ...prev,
                              type: e.target.value,
                            }))
                          }
                          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="technical">Technical</option>
                          <option value="behavioral">Behavioral</option>
                          <option value="cultural">Cultural Fit</option>
                          <option value="final">Final</option>
                          <option value="phone_screen">Phone Screen</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Meeting Link</Label>
                        <Input
                          placeholder="https://..."
                          value={interviewForm.meetingLink}
                          onChange={(e) =>
                            setInterviewForm((prev) => ({
                              ...prev,
                              meetingLink: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Location</Label>
                      <Input
                        placeholder="Office address or virtual"
                        value={interviewForm.location}
                        onChange={(e) =>
                          setInterviewForm((prev) => ({
                            ...prev,
                            location: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => interviewMutation.mutate()}
                        disabled={!interviewForm.scheduledAt || interviewMutation.isPending}
                      >
                        {interviewMutation.isPending ? "Scheduling..." : "Schedule Interview"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowScheduleForm(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {application.interviews.length === 0 && !showScheduleForm ? (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    <Video className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                    No interviews scheduled yet
                  </div>
                ) : (
                  <div className="space-y-2">
                    {application.interviews.map((iv) => (
                      <div
                        key={iv.id}
                        className="rounded-lg border border-border p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium capitalize">
                              {iv.type} Interview
                            </span>
                            <Badge
                              variant={
                                iv.status === "SCHEDULED"
                                  ? "default"
                                  : iv.status === "COMPLETED"
                                  ? "success"
                                  : "destructive"
                              }
                              className="text-[10px]"
                            >
                              {iv.status}
                            </Badge>
                          </div>
                          {iv.rating != null && (
                            <span className="flex items-center gap-1 text-sm">
                              <Star className="h-3.5 w-3.5 text-amber-500" />
                              {iv.rating}/5
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDateTime(iv.scheduledAt)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {iv.duration} min
                          </span>
                          {iv.location && (
                            <span>{iv.location}</span>
                          )}
                        </div>
                        {iv.meetingLink && (
                          <a
                            href={iv.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Join Meeting
                          </a>
                        )}
                        {iv.feedback && (
                          <p className="text-xs text-muted-foreground border-t border-border pt-2 mt-2">
                            {iv.feedback}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Section: Notes */}
            {activeSection === "notes" && (
              <div className="space-y-4">
                {application.notes && (
                  <div className="rounded-lg border border-border p-3">
                    <h4 className="text-xs font-semibold text-muted-foreground mb-1">
                      Existing Notes
                    </h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {application.notes}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Add Notes</Label>
                  <textarea
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="Add notes about this application..."
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (notesInput.trim()) {
                        const combined = application.notes
                          ? `${application.notes}\n\n---\n\n${notesInput.trim()}`
                          : notesInput.trim();
                        notesMutation.mutate(combined);
                      }
                    }}
                    disabled={!notesInput.trim() || notesMutation.isPending}
                  >
                    <MessageSquare className="h-4 w-4" />
                    {notesMutation.isPending ? "Saving..." : "Save Notes"}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default ApplicationDetailModal;
