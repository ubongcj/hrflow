"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { CalendarDays, Plus, Pencil, Loader2, Trash2 } from "lucide-react";
import type { LeavePolicy, LeaveType } from "@prisma/client";

const LEAVE_TYPES: { value: LeaveType; label: string }[] = [
  { value: "ANNUAL", label: "Annual Leave" },
  { value: "SICK", label: "Sick Leave" },
  { value: "MATERNITY", label: "Maternity Leave" },
  { value: "PATERNITY", label: "Paternity Leave" },
  { value: "UNPAID", label: "Unpaid Leave" },
  { value: "COMPASSIONATE", label: "Compassionate Leave" },
  { value: "STUDY", label: "Study Leave" },
];

interface LeavePolicyForm {
  id?: string;
  leaveType: LeaveType;
  daysPerYear: number;
  carryOverLimit: number;
  minNoticeDays: number;
  maxConsecutive: number | null;
  requiresApproval: boolean;
  isActive: boolean;
}

const defaultForm: LeavePolicyForm = {
  leaveType: "ANNUAL",
  daysPerYear: 20,
  carryOverLimit: 5,
  minNoticeDays: 3,
  maxConsecutive: null,
  requiresApproval: true,
  isActive: true,
};

async function fetchPolicies(): Promise<LeavePolicy[]> {
  const res = await fetch("/api/settings/leave-policies");
  if (!res.ok) throw new Error("Failed to fetch leave policies");
  return res.json();
}

async function savePoliciy(data: LeavePolicyForm): Promise<LeavePolicy> {
  const method = data.id ? "PUT" : "POST";
  const url = data.id
    ? `/api/settings/leave-policies/${data.id}`
    : "/api/settings/leave-policies";
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save leave policy");
  return res.json();
}

async function deletePolicy(id: string): Promise<void> {
  const res = await fetch(`/api/settings/leave-policies/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete leave policy");
}

export default function LeavePoliciesPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<LeavePolicyForm>(defaultForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: policies = [], isLoading } = useQuery({
    queryKey: ["leave-policies"],
    queryFn: fetchPolicies,
  });

  const saveMutation = useMutation({
    mutationFn: savePoliciy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-policies"] });
      setDialogOpen(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deletePolicy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-policies"] });
    },
  });

  function resetForm() {
    setForm(defaultForm);
    setEditingId(null);
  }

  function openCreate() {
    resetForm();
    setDialogOpen(true);
  }

  function openEdit(policy: LeavePolicy) {
    setEditingId(policy.id);
    setForm({
      id: policy.id,
      leaveType: policy.leaveType,
      daysPerYear: policy.daysPerYear,
      carryOverLimit: policy.carryOverLimit,
      minNoticeDays: policy.minNoticeDays,
      maxConsecutive: policy.maxConsecutive,
      requiresApproval: policy.requiresApproval,
      isActive: policy.isActive,
    });
    setDialogOpen(true);
  }

  function handleSave() {
    saveMutation.mutate(form);
  }

  function getLeaveLabel(type: LeaveType) {
    return LEAVE_TYPES.find((t) => t.value === type)?.label ?? type;
  }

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
          <h1 className="text-3xl font-bold tracking-tight">Leave Policies</h1>
          <p className="text-muted-foreground mt-1">
            Configure leave types and allowance rules for your organization
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Leave Type
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <CardTitle>Leave Types</CardTitle>
          </div>
          <CardDescription>
            {policies.length} leave {policies.length === 1 ? "type" : "types"} configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Leave Type</TableHead>
                <TableHead className="text-center">Days/Year</TableHead>
                <TableHead className="text-center">Carry Over</TableHead>
                <TableHead className="text-center">Min Notice</TableHead>
                <TableHead className="text-center">Max Consecutive</TableHead>
                <TableHead className="text-center">Approval Required</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {policies.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                    No leave policies configured. Click &quot;Add Leave Type&quot; to get started.
                  </TableCell>
                </TableRow>
              )}
              {policies.map((policy) => (
                <TableRow key={policy.id}>
                  <TableCell className="font-medium">
                    {getLeaveLabel(policy.leaveType)}
                  </TableCell>
                  <TableCell className="text-center">{policy.daysPerYear}</TableCell>
                  <TableCell className="text-center">{policy.carryOverLimit}</TableCell>
                  <TableCell className="text-center">
                    {policy.minNoticeDays} {policy.minNoticeDays === 1 ? "day" : "days"}
                  </TableCell>
                  <TableCell className="text-center">
                    {policy.maxConsecutive ?? "No limit"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={policy.requiresApproval ? "default" : "secondary"}>
                      {policy.requiresApproval ? "Yes" : "No"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={policy.isActive ? "success" : "outline"}>
                      {policy.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(policy)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(policy.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Leave Policy" : "Add Leave Type"}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? "Update the leave policy configuration."
                : "Configure a new leave type for your organization."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Leave Type</Label>
              <Select
                value={form.leaveType}
                onValueChange={(val) =>
                  setForm((f) => ({ ...f, leaveType: val as LeaveType }))
                }
                disabled={!!editingId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map((lt) => (
                    <SelectItem key={lt.value} value={lt.value}>
                      {lt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="daysPerYear">Days Per Year</Label>
                <Input
                  id="daysPerYear"
                  type="number"
                  min={0}
                  value={form.daysPerYear}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, daysPerYear: parseInt(e.target.value) || 0 }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="carryOverLimit">Carry Over Limit</Label>
                <Input
                  id="carryOverLimit"
                  type="number"
                  min={0}
                  value={form.carryOverLimit}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      carryOverLimit: parseInt(e.target.value) || 0,
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minNoticeDays">Min Notice Days</Label>
                <Input
                  id="minNoticeDays"
                  type="number"
                  min={0}
                  value={form.minNoticeDays}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      minNoticeDays: parseInt(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxConsecutive">Max Consecutive Days</Label>
                <Input
                  id="maxConsecutive"
                  type="number"
                  min={0}
                  value={form.maxConsecutive ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      maxConsecutive: e.target.value ? parseInt(e.target.value) : null,
                    }))
                  }
                  placeholder="No limit"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">Requires Approval</p>
                <p className="text-xs text-muted-foreground">
                  Leave requests need manager/HR approval
                </p>
              </div>
              <Switch
                checked={form.requiresApproval}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, requiresApproval: checked }))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">Active</p>
                <p className="text-xs text-muted-foreground">
                  Whether employees can request this leave type
                </p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, isActive: checked }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {editingId ? "Update Policy" : "Create Policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
