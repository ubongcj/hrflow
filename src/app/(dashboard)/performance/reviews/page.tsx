"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardCheck,
  Plus,
  Search,
  Loader2,
  Star,
  Eye,
  Filter,
} from "lucide-react";
import type {
  PerformanceReview,
  ReviewStatus,
  ReviewCycle,
  Employee,
} from "@prisma/client";

type ReviewWithRelations = PerformanceReview & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
  reviewer: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
};

interface ReviewForm {
  employeeId: string;
  reviewerId: string;
  cycle: ReviewCycle;
  period: string;
}

async function fetchReviews(params: {
  status?: string;
  cycle?: string;
  period?: string;
  search?: string;
}): Promise<ReviewWithRelations[]> {
  const sp = new URLSearchParams();
  if (params.status && params.status !== "ALL") sp.set("status", params.status);
  if (params.cycle && params.cycle !== "ALL") sp.set("cycle", params.cycle);
  if (params.period) sp.set("period", params.period);
  if (params.search) sp.set("search", params.search);
  const res = await fetch(`/api/performance/reviews?${sp.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch reviews");
  return res.json();
}

async function createReview(data: ReviewForm): Promise<PerformanceReview> {
  const res = await fetch("/api/performance/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create review");
  return res.json();
}

async function fetchEmployees(): Promise<
  Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">[]
> {
  const res = await fetch("/api/employees?limit=500&fields=id,firstName,lastName,employeeId");
  if (!res.ok) throw new Error("Failed to fetch employees");
  const data = await res.json();
  return data.employees ?? data;
}

const STATUS_STYLES: Record<ReviewStatus, { variant: "default" | "secondary" | "success" | "warning" | "outline"; label: string }> = {
  DRAFT: { variant: "secondary", label: "Draft" },
  IN_PROGRESS: { variant: "warning", label: "In Progress" },
  SUBMITTED: { variant: "default", label: "Submitted" },
  APPROVED: { variant: "success", label: "Approved" },
};

function RatingStars({ rating }: { rating: number | null }) {
  if (rating === null || rating === undefined) {
    return <span className="text-muted-foreground text-sm">Not rated</span>;
  }
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${
            i < Math.round(rating)
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/30"
          }`}
        />
      ))}
      <span className="ml-1 text-sm font-medium">{rating.toFixed(1)}</span>
    </div>
  );
}

export default function PerformanceReviewsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [cycleFilter, setCycleFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("");
  const [form, setForm] = useState<ReviewForm>({
    employeeId: "",
    reviewerId: "",
    cycle: "ANNUAL",
    period: new Date().getFullYear().toString(),
  });

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ["reviews", statusFilter, cycleFilter, periodFilter, search],
    queryFn: () =>
      fetchReviews({
        status: statusFilter,
        cycle: cycleFilter,
        period: periodFilter,
        search,
      }),
  });

  const { data: employees = [] } = useQuery({
    queryKey: ["employees-list"],
    queryFn: fetchEmployees,
  });

  const createMutation = useMutation({
    mutationFn: createReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      setDialogOpen(false);
      setForm({
        employeeId: "",
        reviewerId: "",
        cycle: "ANNUAL",
        period: new Date().getFullYear().toString(),
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Performance Reviews</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track employee performance evaluations
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Review
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by employee name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                </SelectContent>
              </Select>
              <Select value={cycleFilter} onValueChange={setCycleFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Cycle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Cycles</SelectItem>
                  <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                  <SelectItem value="SEMI_ANNUAL">Semi-Annual</SelectItem>
                  <SelectItem value="ANNUAL">Annual</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="text"
                placeholder="Period (e.g. 2026)"
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="w-[160px]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reviews Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Reviews</CardTitle>
              <CardDescription>{reviews.length} performance reviews</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Reviewer</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No reviews found. Create a new review to get started.
                  </TableCell>
                </TableRow>
              )}
              {reviews.map((review) => {
                const statusStyle = STATUS_STYLES[review.status];
                return (
                  <TableRow key={review.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">
                          {review.employee.firstName} {review.employee.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {review.employee.employeeId}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {review.reviewer.firstName} {review.reviewer.lastName}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {review.cycle.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>{review.period}</TableCell>
                    <TableCell>
                      <Badge variant={statusStyle.variant}>
                        {statusStyle.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <RatingStars rating={review.overallRating} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        <Eye className="mr-2 h-3.5 w-3.5" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Review Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Performance Review</DialogTitle>
            <DialogDescription>
              Initiate a new performance review cycle for an employee.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Employee</Label>
              <Select
                value={form.employeeId}
                onValueChange={(val) =>
                  setForm((f) => ({ ...f, employeeId: val }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Reviewer</Label>
              <Select
                value={form.reviewerId}
                onValueChange={(val) =>
                  setForm((f) => ({ ...f, reviewerId: val }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select reviewer" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Review Cycle</Label>
              <Select
                value={form.cycle}
                onValueChange={(val) =>
                  setForm((f) => ({ ...f, cycle: val as ReviewCycle }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                  <SelectItem value="SEMI_ANNUAL">Semi-Annual</SelectItem>
                  <SelectItem value="ANNUAL">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="period">Period</Label>
              <Input
                id="period"
                value={form.period}
                onChange={(e) =>
                  setForm((f) => ({ ...f, period: e.target.value }))
                }
                placeholder="e.g. 2026, Q1 2026"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate(form)}
              disabled={
                createMutation.isPending ||
                !form.employeeId ||
                !form.reviewerId ||
                !form.period
              }
            >
              {createMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Create Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
