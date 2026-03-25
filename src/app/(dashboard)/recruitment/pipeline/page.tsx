"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Kanban,
  Filter,
  Search,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  KanbanBoard,
  type PipelineApplication,
} from "@/components/recruitment/kanban-board";
import { ApplicationDetailModal } from "@/components/recruitment/application-detail-modal";

interface Job {
  id: string;
  title: string;
}

async function fetchPipelineApplications(
  params: Record<string, string>
): Promise<PipelineApplication[]> {
  const searchParams = new URLSearchParams(params);
  const res = await fetch(`/api/applications?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch applications");
  const data = await res.json();
  return data.applications ?? data;
}

async function fetchJobs(): Promise<Job[]> {
  const res = await fetch("/api/jobs?pageSize=100&status=PUBLISHED");
  if (!res.ok) throw new Error("Failed to fetch jobs");
  const data = await res.json();
  return data.jobs ?? data;
}

export default function PipelinePage() {
  const [selectedJobId, setSelectedJobId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const queryParams: Record<string, string> = {
    pageSize: "500",
  };
  if (selectedJobId) queryParams.jobId = selectedJobId;
  if (searchQuery) queryParams.search = searchQuery;

  const {
    data: applications,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["pipeline-applications", queryParams],
    queryFn: () => fetchPipelineApplications(queryParams),
  });

  const { data: jobs } = useQuery({
    queryKey: ["pipeline-jobs"],
    queryFn: fetchJobs,
  });

  function handleCardClick(app: PipelineApplication) {
    setSelectedApplicationId(app.id);
    setModalOpen(true);
  }

  const filteredApplications = applications ?? [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Kanban className="h-6 w-6 text-primary" />
            Recruitment Pipeline
          </h1>
          <p className="text-muted-foreground mt-1">
            Drag and drop candidates between stages to manage your hiring pipeline
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading}
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search candidates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">All Jobs</option>
            {jobs?.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>

        {filteredApplications.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {filteredApplications.length} application{filteredApplications.length !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-lg border border-destructive bg-destructive/5 p-6 text-center">
          <p className="text-destructive font-medium">Failed to load pipeline data</p>
          <p className="text-sm text-muted-foreground mt-1">Please try refreshing the page.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex-shrink-0 w-72">
              <div className="h-6 w-24 bg-muted animate-pulse rounded mb-3" />
              <div className="space-y-2 rounded-lg bg-muted/30 p-2 min-h-[200px]">
                {Array.from({ length: Math.floor(Math.random() * 3) + 1 }).map(
                  (_, j) => (
                    <div
                      key={j}
                      className="h-24 bg-muted animate-pulse rounded-lg"
                    />
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && filteredApplications.length === 0 && (
        <div className="rounded-lg border border-border bg-muted/20 py-16 text-center">
          <Kanban className="h-12 w-12 mx-auto text-muted-foreground/40" />
          <h3 className="mt-4 text-lg font-semibold">No applications found</h3>
          <p className="text-muted-foreground mt-1">
            {selectedJobId || searchQuery
              ? "Try adjusting your filters."
              : "Applications will appear here once candidates apply to your published jobs."}
          </p>
        </div>
      )}

      {/* Kanban Board */}
      {!isLoading && !error && filteredApplications.length > 0 && (
        <KanbanBoard
          applications={filteredApplications}
          onCardClick={handleCardClick}
        />
      )}

      {/* Application Detail Modal */}
      <ApplicationDetailModal
        applicationId={selectedApplicationId}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </div>
  );
}
