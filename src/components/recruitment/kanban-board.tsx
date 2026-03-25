"use client";

import { useState, useRef, type DragEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Briefcase,
  Calendar,
  Star,
  GripVertical,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";

export interface PipelineApplication {
  id: string;
  stage: string;
  appliedAt: string;
  aiScore: number | null;
  notes: string | null;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    aiScore: number | null;
  };
  job: {
    id: string;
    title: string;
  };
}

interface KanbanBoardProps {
  applications: PipelineApplication[];
  onCardClick: (application: PipelineApplication) => void;
}

const STAGES = [
  { key: "NEW", label: "New", color: "bg-blue-500", bgLight: "bg-blue-50 dark:bg-blue-950/30", borderColor: "border-blue-200 dark:border-blue-800" },
  { key: "SCREENED", label: "Screened", color: "bg-purple-500", bgLight: "bg-purple-50 dark:bg-purple-950/30", borderColor: "border-purple-200 dark:border-purple-800" },
  { key: "INTERVIEW", label: "Interview", color: "bg-amber-500", bgLight: "bg-amber-50 dark:bg-amber-950/30", borderColor: "border-amber-200 dark:border-amber-800" },
  { key: "OFFER", label: "Offer", color: "bg-emerald-500", bgLight: "bg-emerald-50 dark:bg-emerald-950/30", borderColor: "border-emerald-200 dark:border-emerald-800" },
  { key: "HIRED", label: "Hired", color: "bg-green-500", bgLight: "bg-green-50 dark:bg-green-950/30", borderColor: "border-green-200 dark:border-green-800" },
  { key: "REJECTED", label: "Rejected", color: "bg-red-500", bgLight: "bg-red-50 dark:bg-red-950/30", borderColor: "border-red-200 dark:border-red-800" },
] as const;

async function updateApplicationStage(
  applicationId: string,
  stage: string
): Promise<void> {
  const res = await fetch(`/api/applications/${applicationId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Failed to update" }));
    throw new Error(error.message || "Failed to update application stage");
  }
}

export function KanbanBoard({ applications, onCardClick }: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [optimisticStages, setOptimisticStages] = useState<Record<string, string>>({});
  const dragCounter = useRef<Record<string, number>>({});

  const mutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      updateApplicationStage(id, stage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-applications"] });
    },
    onError: (_error, variables) => {
      setOptimisticStages((prev) => {
        const next = { ...prev };
        delete next[variables.id];
        return next;
      });
    },
  });

  function getEffectiveStage(app: PipelineApplication): string {
    return optimisticStages[app.id] ?? app.stage;
  }

  function getColumnApps(stageKey: string): PipelineApplication[] {
    return applications.filter((app) => getEffectiveStage(app) === stageKey);
  }

  function handleDragStart(e: DragEvent<HTMLDivElement>, app: PipelineApplication) {
    setDraggedId(app.id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", app.id);
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "0.5";
    }
  }

  function handleDragEnd(e: DragEvent<HTMLDivElement>) {
    setDraggedId(null);
    setDragOverColumn(null);
    dragCounter.current = {};
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "1";
    }
  }

  function handleDragEnter(e: DragEvent<HTMLDivElement>, stageKey: string) {
    e.preventDefault();
    dragCounter.current[stageKey] = (dragCounter.current[stageKey] ?? 0) + 1;
    setDragOverColumn(stageKey);
  }

  function handleDragLeave(_e: DragEvent<HTMLDivElement>, stageKey: string) {
    dragCounter.current[stageKey] = (dragCounter.current[stageKey] ?? 1) - 1;
    if (dragCounter.current[stageKey] <= 0) {
      dragCounter.current[stageKey] = 0;
      if (dragOverColumn === stageKey) {
        setDragOverColumn(null);
      }
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>, stageKey: string) {
    e.preventDefault();
    setDragOverColumn(null);
    dragCounter.current = {};

    const appId = e.dataTransfer.getData("text/plain");
    if (!appId) return;

    const app = applications.find((a) => a.id === appId);
    if (!app) return;

    const currentStage = getEffectiveStage(app);
    if (currentStage === stageKey) return;

    setOptimisticStages((prev) => ({ ...prev, [appId]: stageKey }));
    mutation.mutate({ id: appId, stage: stageKey });
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 min-h-[calc(100vh-300px)]">
      {STAGES.map((stage) => {
        const columnApps = getColumnApps(stage.key);
        const isOver = dragOverColumn === stage.key;

        return (
          <div
            key={stage.key}
            className="flex-shrink-0 w-72 flex flex-col"
            onDragEnter={(e) => handleDragEnter(e, stage.key)}
            onDragLeave={(e) => handleDragLeave(e, stage.key)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, stage.key)}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <div className={cn("h-3 w-3 rounded-full", stage.color)} />
                <h3 className="font-semibold text-sm">{stage.label}</h3>
              </div>
              <span className="text-xs font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                {columnApps.length}
              </span>
            </div>

            {/* Column Body */}
            <div
              className={cn(
                "flex-1 rounded-lg border-2 border-dashed p-2 space-y-2 transition-colors duration-200",
                isOver
                  ? cn("border-primary/50", stage.bgLight)
                  : "border-transparent bg-muted/30",
                isOver && "ring-2 ring-primary/20"
              )}
            >
              {columnApps.length === 0 && (
                <div className="flex items-center justify-center h-20 text-xs text-muted-foreground">
                  {isOver ? "Drop here" : "No applications"}
                </div>
              )}

              {columnApps.map((app) => (
                <KanbanCard
                  key={app.id}
                  application={app}
                  isDragging={draggedId === app.id}
                  onDragStart={(e) => handleDragStart(e, app)}
                  onDragEnd={handleDragEnd}
                  onClick={() => onCardClick(app)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface KanbanCardProps {
  application: PipelineApplication;
  isDragging: boolean;
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd: (e: DragEvent<HTMLDivElement>) => void;
  onClick: () => void;
}

function KanbanCard({
  application,
  isDragging,
  onDragStart,
  onDragEnd,
  onClick,
}: KanbanCardProps) {
  const app = application;
  const score = app.aiScore ?? app.candidate.aiScore;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={cn(
        "group rounded-lg border border-border bg-card p-3 shadow-sm cursor-grab active:cursor-grabbing hover:shadow-md transition-all duration-150",
        isDragging && "opacity-50 rotate-1 scale-95"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <p className="font-medium text-sm truncate">
              {app.candidate.firstName} {app.candidate.lastName}
            </p>
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <Briefcase className="h-3 w-3 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground truncate">
              {app.job.title}
            </p>
          </div>
        </div>
        <GripVertical className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground shrink-0" />
      </div>

      <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-border/50">
        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {formatDate(app.appliedAt, { month: "short", day: "numeric" })}
        </span>
        {score != null && (
          <Badge variant="outline" className="text-[11px] h-5 px-1.5 gap-0.5">
            <Star className="h-3 w-3 text-amber-500" />
            {score.toFixed(1)}
          </Badge>
        )}
      </div>
    </div>
  );
}

export default KanbanBoard;
