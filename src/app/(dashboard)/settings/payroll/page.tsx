"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Banknote,
  Calculator,
  Shield,
  Clock,
  Gift,
  Save,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type { PayrollSettings, PayFrequency } from "@prisma/client";

interface TaxBracket {
  min: number;
  max: number | null;
  rate: number;
}

interface PayrollForm {
  payFrequency: PayFrequency;
  payDay: number;
  pensionRate: number;
  employerPensionRate: number;
  nhfRate: number;
  nhisRate: number;
  overtimeMultiplier: number;
  weekendMultiplier: number;
  holidayMultiplier: number;
  taxBrackets: TaxBracket[];
  thirteenthMonth: boolean;
  gratuityEnabled: boolean;
  gratuityYears: number;
  gratuityRate: number;
}

const defaultBrackets: TaxBracket[] = [
  { min: 0, max: 300000, rate: 7 },
  { min: 300001, max: 600000, rate: 11 },
  { min: 600001, max: 1100000, rate: 15 },
  { min: 1100001, max: 1600000, rate: 19 },
  { min: 1600001, max: 3200000, rate: 21 },
  { min: 3200001, max: null, rate: 24 },
];

async function fetchPayrollSettings(): Promise<PayrollSettings> {
  const res = await fetch("/api/settings/payroll");
  if (!res.ok) throw new Error("Failed to fetch payroll settings");
  return res.json();
}

async function updatePayrollSettings(data: PayrollForm): Promise<PayrollSettings> {
  const res = await fetch("/api/settings/payroll", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update payroll settings");
  return res.json();
}

export default function PayrollSettingsPage() {
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState("");

  const { data: settings, isLoading } = useQuery({
    queryKey: ["payroll-settings"],
    queryFn: fetchPayrollSettings,
  });

  const [form, setForm] = useState<PayrollForm | null>(null);

  const merged: PayrollForm = form ?? {
    payFrequency: settings?.payFrequency ?? "MONTHLY",
    payDay: settings?.payDay ?? 25,
    pensionRate: settings?.pensionRate ?? 8.0,
    employerPensionRate: settings?.employerPensionRate ?? 10.0,
    nhfRate: settings?.nhfRate ?? 2.5,
    nhisRate: settings?.nhisRate ?? 5.0,
    overtimeMultiplier: settings?.overtimeMultiplier ?? 1.5,
    weekendMultiplier: settings?.weekendMultiplier ?? 2.0,
    holidayMultiplier: settings?.holidayMultiplier ?? 2.0,
    taxBrackets: (settings?.taxBrackets as unknown as TaxBracket[]) ?? defaultBrackets,
    thirteenthMonth: settings?.thirteenthMonth ?? true,
    gratuityEnabled: settings?.gratuityEnabled ?? false,
    gratuityYears: settings?.gratuityYears ?? 5,
    gratuityRate: settings?.gratuityRate ?? 100.0,
  };

  const mutation = useMutation({
    mutationFn: updatePayrollSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payroll-settings"] });
      setSuccessMsg("Payroll settings saved successfully.");
      setTimeout(() => setSuccessMsg(""), 3000);
    },
  });

  function update<K extends keyof PayrollForm>(field: K, value: PayrollForm[K]) {
    setForm((prev) => ({
      ...(prev ?? merged),
      [field]: value,
    }));
  }

  function updateBracket(index: number, field: keyof TaxBracket, value: number | null) {
    const brackets = [...merged.taxBrackets];
    brackets[index] = { ...brackets[index], [field]: value };
    update("taxBrackets", brackets);
  }

  function addBracket() {
    const brackets = [...merged.taxBrackets];
    const lastMax = brackets[brackets.length - 1]?.max;
    brackets.push({
      min: lastMax ? lastMax + 1 : 0,
      max: null,
      rate: 0,
    });
    update("taxBrackets", brackets);
  }

  function removeBracket(index: number) {
    const brackets = merged.taxBrackets.filter((_, i) => i !== index);
    update("taxBrackets", brackets);
  }

  function handleSave() {
    mutation.mutate(merged);
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Payroll Settings</h1>
          <p className="text-muted-foreground mt-1">
            Configure payroll calculations, tax brackets, and deductions
          </p>
        </div>
        <Button onClick={handleSave} disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save All Settings
        </Button>
      </div>

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {mutation.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {mutation.error?.message || "An error occurred while saving."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pay Schedule */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-primary" />
              <CardTitle>Pay Schedule</CardTitle>
            </div>
            <CardDescription>Pay frequency and pay day configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Pay Frequency</Label>
              <Select
                value={merged.payFrequency}
                onValueChange={(val) => update("payFrequency", val as PayFrequency)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEEKLY">Weekly</SelectItem>
                  <SelectItem value="BI_WEEKLY">Bi-Weekly</SelectItem>
                  <SelectItem value="MONTHLY">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payDay">
                Pay Day ({merged.payFrequency === "MONTHLY" ? "Day of Month" : "Day of Week"})
              </Label>
              <Input
                id="payDay"
                type="number"
                min={1}
                max={merged.payFrequency === "MONTHLY" ? 31 : 7}
                value={merged.payDay}
                onChange={(e) => update("payDay", parseInt(e.target.value) || 1)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Statutory Deductions */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle>Statutory Deductions</CardTitle>
            </div>
            <CardDescription>Pension, NHF, and NHIS rates</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pensionRate">Employee Pension (%)</Label>
                <Input
                  id="pensionRate"
                  type="number"
                  step="0.1"
                  min={0}
                  value={merged.pensionRate}
                  onChange={(e) =>
                    update("pensionRate", parseFloat(e.target.value) || 0)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="employerPensionRate">Employer Pension (%)</Label>
                <Input
                  id="employerPensionRate"
                  type="number"
                  step="0.1"
                  min={0}
                  value={merged.employerPensionRate}
                  onChange={(e) =>
                    update("employerPensionRate", parseFloat(e.target.value) || 0)
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nhfRate">NHF Rate (%)</Label>
                <Input
                  id="nhfRate"
                  type="number"
                  step="0.1"
                  min={0}
                  value={merged.nhfRate}
                  onChange={(e) =>
                    update("nhfRate", parseFloat(e.target.value) || 0)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nhisRate">NHIS Rate (%)</Label>
                <Input
                  id="nhisRate"
                  type="number"
                  step="0.1"
                  min={0}
                  value={merged.nhisRate}
                  onChange={(e) =>
                    update("nhisRate", parseFloat(e.target.value) || 0)
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Overtime Multipliers */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <CardTitle>Overtime Multipliers</CardTitle>
            </div>
            <CardDescription>Rate multipliers for overtime work</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="overtimeMultiplier">Regular Overtime (x)</Label>
              <Input
                id="overtimeMultiplier"
                type="number"
                step="0.1"
                min={1}
                value={merged.overtimeMultiplier}
                onChange={(e) =>
                  update("overtimeMultiplier", parseFloat(e.target.value) || 1)
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weekendMultiplier">Weekend Overtime (x)</Label>
              <Input
                id="weekendMultiplier"
                type="number"
                step="0.1"
                min={1}
                value={merged.weekendMultiplier}
                onChange={(e) =>
                  update("weekendMultiplier", parseFloat(e.target.value) || 1)
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holidayMultiplier">Holiday Overtime (x)</Label>
              <Input
                id="holidayMultiplier"
                type="number"
                step="0.1"
                min={1}
                value={merged.holidayMultiplier}
                onChange={(e) =>
                  update("holidayMultiplier", parseFloat(e.target.value) || 1)
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Benefits */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" />
              <CardTitle>Benefits</CardTitle>
            </div>
            <CardDescription>13th month pay and gratuity settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">13th Month Pay</p>
                <p className="text-xs text-muted-foreground">
                  Pay an additional month salary annually
                </p>
              </div>
              <Switch
                checked={merged.thirteenthMonth}
                onCheckedChange={(checked) => update("thirteenthMonth", checked)}
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">Gratuity</p>
                <p className="text-xs text-muted-foreground">
                  End-of-service gratuity payment
                </p>
              </div>
              <Switch
                checked={merged.gratuityEnabled}
                onCheckedChange={(checked) => update("gratuityEnabled", checked)}
              />
            </div>

            {merged.gratuityEnabled && (
              <div className="grid grid-cols-2 gap-4 pl-2">
                <div className="space-y-2">
                  <Label htmlFor="gratuityYears">Min Years of Service</Label>
                  <Input
                    id="gratuityYears"
                    type="number"
                    min={1}
                    value={merged.gratuityYears}
                    onChange={(e) =>
                      update("gratuityYears", parseInt(e.target.value) || 1)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gratuityRate">Rate (% of monthly salary per year)</Label>
                  <Input
                    id="gratuityRate"
                    type="number"
                    step="0.1"
                    min={0}
                    value={merged.gratuityRate}
                    onChange={(e) =>
                      update("gratuityRate", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tax Brackets */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Tax Brackets (PAYE)</CardTitle>
                <CardDescription className="mt-1">
                  Nigerian PAYE tax brackets for income tax calculation
                </CardDescription>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={addBracket}>
              <Plus className="mr-2 h-4 w-4" />
              Add Bracket
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Minimum (NGN)</TableHead>
                <TableHead>Maximum (NGN)</TableHead>
                <TableHead>Rate (%)</TableHead>
                <TableHead className="w-16">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {merged.taxBrackets.map((bracket, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      value={bracket.min}
                      onChange={(e) =>
                        updateBracket(index, "min", parseInt(e.target.value) || 0)
                      }
                      className="w-40"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      value={bracket.max ?? ""}
                      onChange={(e) =>
                        updateBracket(
                          index,
                          "max",
                          e.target.value ? parseInt(e.target.value) : null
                        )
                      }
                      placeholder="Unlimited"
                      className="w-40"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={bracket.rate}
                      onChange={(e) =>
                        updateBracket(index, "rate", parseFloat(e.target.value) || 0)
                      }
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeBracket(index)}
                      disabled={merged.taxBrackets.length <= 1}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
