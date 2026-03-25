"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GraduationCap,
  Plus,
  Loader2,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Search,
  UserPlus,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { Training, TrainingAssignment, TrainingStatus, Employee } from "@prisma/client";

type TrainingWithAssignments = Training & {
  assignments: (TrainingAssignment & {
    employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
  })[];
  _count: { assignments: number };
};

interface TrainingForm {
  title: string;
  description: string;
  provider: string;
  duration: number | null;
  url: string;
  isRequired: boolean;
}

interface AssignForm {
  trainingId: string;
  employeeIds: string[];
  dueDate: string;
}

async function fetchTrainings(): Promise<TrainingWithAssignments[]> {
  const res = await fetch("/api/training");
  if (!res.ok) throw new Error("Failed to fetch trainings");
  return res.json();
}

async function createTraining(data: TrainingForm): Promise<Training> {
  const res = await fetch("/api/training", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create training");
  return res.json();
}

async function assignTraining(data: AssignForm): Promise<TrainingAssignment[]> {
  const res = await fetch("/api/training/assign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to assign training");
  return res.json();
}

async function updateAssignmentStatus(
  id: string,
  status: TrainingStatus
): Promise<TrainingAssignment> {
  const res = await fetch(`/api/training/assignments/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update assignment");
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

const STATUS_STYLES: Record<
  TrainingStatus,
  { variant: "default" | "secondary" | "success" | "warning" | "destructive"; label: string }
> = {
  NOT_STARTED: { variant: "secondary", label: "Not Started" },
  IN_PROGRESS: { variant: "warning", label: "In Progress" },
  COMPLETED: { variant: "success", label: "Completed" },
  OVERDUE: { variant: "destructive", label: "Overdue" },
};

export default function TrainingPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedTraining, setSelectedTraining] =
    useState<TrainingWithAssignments | null>(null);
  const [search, setSearch] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [form, setForm] = useState<TrainingForm>({
    title: "",
    description: "",
    provider: "",
    duration: null,
    url: "",
    isRequired: false,
  });
  const [assignForm, setAssignForm] = useState<AssignForm>({
    trainingId: "",
    employeeIds: [],
    dueDate: "",
  });

  const { data: trainings = [], isLoading } = useQuery({
    queryKey: ["trainings"],
    queryFn: fetchTrainings,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ["employees-list"],
    queryFn: fetchEmployees,
  });

  const createMutation = useMutation({
    mutationFn: createTraining,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainings"] });
      setCreateOpen(false);
      setForm({
        title: "",
        description: "",
        provider: "",
        duration: null,
        url: "",
        isRequired: false,
      });
    },
  });

  const assignMutation = useMutation({
    mutationFn: assignTraining,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainings"] });
      setAssignOpen(false);
      setAssignForm({ trainingId: "", employeeIds: [], dueDate: "" });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TrainingStatus }) =>
      updateAssignmentStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainings"] });
    },
  });

  function openAssign(training: TrainingWithAssignments) {
    setAssignForm({
      trainingId: training.id,
      employeeIds: [],
      dueDate: "",
    });
    setAssignOpen(true);
  }

  function toggleEmployeeSelection(empId: string) {
    setAssignForm((f) => ({
      ...f,
      employeeIds: f.employeeIds.includes(empId)
        ? f.employeeIds.filter((id) => id !== empId)
        : [...f.employeeIds, empId],
    }));
  }

  const filteredTrainings = trainings.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.provider ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const filteredEmployees = employees.filter(
    (e) =>
      `${e.firstName} ${e.lastName} ${e.employeeId}`
        .toLowerCase()
        .includes(employeeSearch.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Training Programs</h1>
          <p className="text-muted-foreground mt-1">
            Manage training programs and track employee development
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Training
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search trainings..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Training Programs List */}
      <Tabs defaultValue="programs">
        <TabsList>
          <TabsTrigger value="programs">
            <GraduationCap className="mr-2 h-4 w-4" />
            Programs ({trainings.length})
          </TabsTrigger>
          <TabsTrigger value="assignments">
            <Users className="mr-2 h-4 w-4" />
            All Assignments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="programs" className="mt-4">
          {filteredTrainings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <GraduationCap className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <p className="text-lg font-medium text-muted-foreground">
                  No training programs
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Create your first training program to get started.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTrainings.map((training) => {
                const totalAssigned = training._count?.assignments ?? training.assignments?.length ?? 0;
                const completed =
                  training.assignments?.filter(
                    (a) => a.status === "COMPLETED"
                  ).length ?? 0;
                const completionRate =
                  totalAssigned > 0
                    ? Math.round((completed / totalAssigned) * 100)
                    : 0;

                return (
                  <Card
                    key={training.id}
                    className="flex flex-col cursor-pointer transition-shadow hover:shadow-md"
                    onClick={() => setSelectedTraining(training)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-base line-clamp-1">
                          {training.title}
                        </CardTitle>
                        <div className="flex gap-1 shrink-0 ml-2">
                          {training.isRequired && (
                            <Badge variant="destructive" className="text-xs">
                              Required
                            </Badge>
                          )}
                        </div>
                      </div>
                      {training.provider && (
                        <CardDescription>{training.provider}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="flex-1 space-y-3">
                      {training.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {training.description}
                        </p>
                      )}

                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {training.duration && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {training.duration} hrs
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {totalAssigned} assigned
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Completion</span>
                          <span className="font-medium">{completionRate}%</span>
                        </div>
                        <Progress value={completionRate} className="h-1.5" />
                      </div>
                    </CardContent>
                    <div className="p-6 pt-0 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAssign(training);
                        }}
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                        Assign
                      </Button>
                      {training.url && (
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={training.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="assignments" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Training</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainings.flatMap((t) =>
                    (t.assignments ?? []).map((a) => {
                      const style = STATUS_STYLES[a.status];
                      return (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium">{t.title}</TableCell>
                          <TableCell>
                            {a.employee.firstName} {a.employee.lastName}
                          </TableCell>
                          <TableCell>
                            <Badge variant={style.variant}>{style.label}</Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(a.assignedAt)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {a.dueDate ? formatDate(a.dueDate) : "-"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {a.completedAt ? formatDate(a.completedAt) : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            {a.status !== "COMPLETED" && (
                              <Select
                                value={a.status}
                                onValueChange={(val) =>
                                  statusMutation.mutate({
                                    id: a.id,
                                    status: val as TrainingStatus,
                                  })
                                }
                              >
                                <SelectTrigger className="w-[130px] h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                                  <SelectItem value="COMPLETED">Completed</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                            {a.status === "COMPLETED" && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 ml-auto" />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                  {trainings.every((t) => (t.assignments ?? []).length === 0) && (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="text-center py-12 text-muted-foreground"
                      >
                        No training assignments yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Training Detail Dialog */}
      <Dialog
        open={!!selectedTraining}
        onOpenChange={() => setSelectedTraining(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedTraining && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedTraining.title}</DialogTitle>
                <DialogDescription>
                  {selectedTraining.provider &&
                    `by ${selectedTraining.provider} | `}
                  {selectedTraining.duration &&
                    `${selectedTraining.duration} hours | `}
                  {selectedTraining.isRequired ? "Mandatory" : "Optional"}
                </DialogDescription>
              </DialogHeader>

              {selectedTraining.description && (
                <p className="text-sm text-muted-foreground">
                  {selectedTraining.description}
                </p>
              )}

              <div className="space-y-2">
                <h4 className="font-medium text-sm">
                  Assignments ({selectedTraining.assignments?.length ?? 0})
                </h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Score</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(selectedTraining.assignments ?? []).map((a) => {
                      const style = STATUS_STYLES[a.status];
                      return (
                        <TableRow key={a.id}>
                          <TableCell>
                            {a.employee.firstName} {a.employee.lastName}
                          </TableCell>
                          <TableCell>
                            <Badge variant={style.variant}>{style.label}</Badge>
                          </TableCell>
                          <TableCell>
                            {a.score !== null ? `${a.score}%` : "-"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {(selectedTraining.assignments ?? []).length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={3}
                          className="text-center py-8 text-muted-foreground"
                        >
                          No employees assigned yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Training Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Training Program</DialogTitle>
            <DialogDescription>
              Add a new training program for your organization.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="trainTitle">Title</Label>
              <Input
                id="trainTitle"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="e.g. Advanced Excel Training"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trainDesc">Description</Label>
              <Textarea
                id="trainDesc"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                rows={3}
                placeholder="Training objectives and curriculum..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="trainProvider">Provider</Label>
                <Input
                  id="trainProvider"
                  value={form.provider}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, provider: e.target.value }))
                  }
                  placeholder="e.g. Udemy, Internal"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="trainDuration">Duration (hours)</Label>
                <Input
                  id="trainDuration"
                  type="number"
                  min={0}
                  value={form.duration ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      duration: e.target.value ? parseInt(e.target.value) : null,
                    }))
                  }
                  placeholder="e.g. 8"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="trainUrl">URL</Label>
              <Input
                id="trainUrl"
                type="url"
                value={form.url}
                onChange={(e) =>
                  setForm((f) => ({ ...f, url: e.target.value }))
                }
                placeholder="https://..."
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">Required Training</p>
                <p className="text-xs text-muted-foreground">
                  Mark as mandatory for assigned employees
                </p>
              </div>
              <Switch
                checked={form.isRequired}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, isRequired: checked }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate(form)}
              disabled={createMutation.isPending || !form.title}
            >
              {createMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Create Training
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Training Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Training</DialogTitle>
            <DialogDescription>
              Select employees to assign this training to.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="empSearch">Search Employees</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="empSearch"
                  placeholder="Search employees..."
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <ScrollArea className="h-56 rounded-md border p-2">
              <div className="space-y-1">
                {filteredEmployees.map((emp) => (
                  <label
                    key={emp.id}
                    className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted cursor-pointer"
                  >
                    <Checkbox
                      checked={assignForm.employeeIds.includes(emp.id)}
                      onCheckedChange={() => toggleEmployeeSelection(emp.id)}
                    />
                    <div>
                      <p className="text-sm font-medium">
                        {emp.firstName} {emp.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {emp.employeeId}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </ScrollArea>

            <p className="text-xs text-muted-foreground">
              {assignForm.employeeIds.length} employee(s) selected
            </p>

            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date (optional)</Label>
              <Input
                id="dueDate"
                type="date"
                value={assignForm.dueDate}
                onChange={(e) =>
                  setAssignForm((f) => ({ ...f, dueDate: e.target.value }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => assignMutation.mutate(assignForm)}
              disabled={
                assignMutation.isPending || assignForm.employeeIds.length === 0
              }
            >
              {assignMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Assign ({assignForm.employeeIds.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
