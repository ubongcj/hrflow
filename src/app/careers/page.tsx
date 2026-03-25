"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  MapPin,
  Briefcase,
  Clock,
  ChevronRight,
  Building2,
  Globe,
  Filter,
  Users,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";

interface PublicJob {
  id: string;
  title: string;
  slug: string;
  description: string;
  location: string | null;
  workMode: string;
  experienceLevel: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  showSalary: boolean;
  positions: number;
  closingDate: string | null;
  createdAt: string;
  department: { id: string; name: string };
}

interface CareersResponse {
  jobs: PublicJob[];
  total: number;
  departments: { id: string; name: string }[];
}

const workModeLabels: Record<string, string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ON_SITE: "On-site",
};

const workModeIcons: Record<string, typeof Globe> = {
  REMOTE: Globe,
  HYBRID: Building2,
  ON_SITE: MapPin,
};

const experienceLabels: Record<string, string> = {
  ENTRY: "Entry Level",
  MID: "Mid Level",
  SENIOR: "Senior Level",
  LEAD: "Lead / Principal",
  EXECUTIVE: "Executive",
};

async function fetchPublicJobs(
  params: Record<string, string>
): Promise<CareersResponse> {
  const searchParams = new URLSearchParams(params);
  const res = await fetch(`/api/careers/jobs?${searchParams.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch jobs");
  return res.json();
}

function timeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} week${Math.floor(diffDays / 7) > 1 ? "s" : ""} ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} month${Math.floor(diffDays / 30) > 1 ? "s" : ""} ago`;
  return `${Math.floor(diffDays / 365)} year${Math.floor(diffDays / 365) > 1 ? "s" : ""} ago`;
}

export default function CareersPage() {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [workModeFilter, setWorkModeFilter] = useState("");
  const [experienceFilter, setExperienceFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const queryParams: Record<string, string> = {
    status: "PUBLISHED",
    pageSize: "50",
  };
  if (search) queryParams.search = search;
  if (departmentFilter) queryParams.departmentId = departmentFilter;
  if (workModeFilter) queryParams.workMode = workModeFilter;
  if (experienceFilter) queryParams.experienceLevel = experienceFilter;

  const { data, isLoading } = useQuery({
    queryKey: ["careers-jobs", queryParams],
    queryFn: () => fetchPublicJobs(queryParams),
  });

  const jobs = data?.jobs ?? [];
  const departments = data?.departments ?? [];
  const hasActiveFilters = departmentFilter || workModeFilter || experienceFilter;

  return (
    <div className="min-h-screen bg-background">
      {/* Header / Hero */}
      <header className="relative overflow-hidden border-b border-border bg-gradient-to-br from-primary/5 via-background to-primary/10">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 backdrop-blur px-4 py-1.5 text-sm font-medium">
              <Sparkles className="h-4 w-4 text-primary" />
              Powered by HRFlow
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
              Join Our Team
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Discover exciting career opportunities and help us build the future.
              We are looking for talented individuals who share our passion for innovation.
            </p>
          </div>

          {/* Search Bar */}
          <div className="mt-8 max-w-xl mx-auto">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search positions by title or keyword..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-12 pl-12 pr-4 text-base rounded-full border-2 shadow-sm"
              />
            </div>
          </div>

          {/* Quick Stats */}
          <div className="mt-8 flex items-center justify-center gap-8 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Briefcase className="h-4 w-4" />
              {data?.total ?? 0} Open Positions
            </span>
            <span className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4" />
              {departments.length} Departments
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Filters */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {isLoading ? "Loading..." : `${jobs.length} position${jobs.length !== 1 ? "s" : ""} available`}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className={cn(hasActiveFilters && "border-primary text-primary")}
            >
              <Filter className="h-4 w-4" />
              Filters
              {hasActiveFilters && (
                <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                  {[departmentFilter, workModeFilter, experienceFilter].filter(Boolean).length}
                </span>
              )}
            </Button>
          </div>

          {showFilters && (
            <div className="flex flex-wrap gap-3 rounded-lg border border-border bg-muted/30 p-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Department</label>
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">All Departments</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Work Mode</label>
                <select
                  value={workModeFilter}
                  onChange={(e) => setWorkModeFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">All Modes</option>
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ON_SITE">On-site</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Experience</label>
                <select
                  value={experienceFilter}
                  onChange={(e) => setExperienceFilter(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">All Levels</option>
                  {Object.entries(experienceLabels).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters && (
                <div className="flex items-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDepartmentFilter("");
                      setWorkModeFilter("");
                      setExperienceFilter("");
                    }}
                  >
                    Clear all
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && jobs.length === 0 && (
          <div className="py-20 text-center">
            <Briefcase className="h-14 w-14 mx-auto text-muted-foreground/30" />
            <h3 className="mt-4 text-xl font-semibold">No positions available</h3>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto">
              {search || hasActiveFilters
                ? "Try adjusting your search or filters to find open positions."
                : "There are no open positions at the moment. Please check back later."}
            </p>
          </div>
        )}

        {/* Job Cards */}
        {!isLoading && jobs.length > 0 && (
          <div className="space-y-4">
            {jobs.map((job) => {
              const WorkModeIcon = workModeIcons[job.workMode] ?? Briefcase;

              return (
                <Link
                  key={job.id}
                  href={`/careers/${job.slug}`}
                  className="block group"
                >
                  <Card className="transition-all duration-200 hover:shadow-lg hover:border-primary/30 group-hover:-translate-y-0.5">
                    <CardContent className="p-6">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div className="flex-1 min-w-0 space-y-3">
                          <div>
                            <h2 className="text-lg font-semibold group-hover:text-primary transition-colors">
                              {job.title}
                            </h2>
                            <p className="text-sm text-muted-foreground mt-0.5">
                              {job.department.name}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline" className="gap-1 font-normal">
                              <WorkModeIcon className="h-3 w-3" />
                              {workModeLabels[job.workMode]}
                            </Badge>
                            <Badge variant="outline" className="gap-1 font-normal">
                              <Clock className="h-3 w-3" />
                              {experienceLabels[job.experienceLevel] ?? job.experienceLevel}
                            </Badge>
                            {job.location && (
                              <Badge variant="outline" className="gap-1 font-normal">
                                <MapPin className="h-3 w-3" />
                                {job.location}
                              </Badge>
                            )}
                            {job.positions > 1 && (
                              <Badge variant="outline" className="gap-1 font-normal">
                                <Users className="h-3 w-3" />
                                {job.positions} positions
                              </Badge>
                            )}
                          </div>

                          {job.showSalary && (job.salaryMin || job.salaryMax) && (
                            <p className="text-sm font-medium text-primary">
                              {job.salaryMin && job.salaryMax
                                ? `${formatCurrency(job.salaryMin, job.currency)} - ${formatCurrency(job.salaryMax, job.currency)}`
                                : job.salaryMin
                                ? `From ${formatCurrency(job.salaryMin, job.currency)}`
                                : `Up to ${formatCurrency(job.salaryMax!, job.currency)}`}
                            </p>
                          )}

                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {job.description.slice(0, 200)}
                            {job.description.length > 200 ? "..." : ""}
                          </p>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-3 shrink-0">
                          <span className="text-xs text-muted-foreground">
                            {timeAgo(job.createdAt)}
                          </span>
                          <div className="flex items-center gap-1 text-sm font-medium text-primary group-hover:gap-2 transition-all">
                            Apply
                            <ChevronRight className="h-4 w-4" />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 text-center text-sm text-muted-foreground">
          <p>
            Powered by{" "}
            <span className="font-semibold text-foreground">HRFlow</span>
            {" "}&middot; Equal Opportunity Employer
          </p>
        </div>
      </footer>
    </div>
  );
}
