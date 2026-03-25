"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Building2,
  Globe,
  Palette,
  DollarSign,
  Save,
  Upload,
  Loader2,
} from "lucide-react";
import type { Company } from "@prisma/client";

const CURRENCIES = [
  { value: "NGN", label: "Nigerian Naira (NGN)" },
  { value: "USD", label: "US Dollar (USD)" },
  { value: "GBP", label: "British Pound (GBP)" },
  { value: "EUR", label: "Euro (EUR)" },
  { value: "GHS", label: "Ghanaian Cedi (GHS)" },
  { value: "KES", label: "Kenyan Shilling (KES)" },
  { value: "ZAR", label: "South African Rand (ZAR)" },
];

const TIMEZONES = [
  { value: "Africa/Lagos", label: "Africa/Lagos (WAT)" },
  { value: "Africa/Nairobi", label: "Africa/Nairobi (EAT)" },
  { value: "Africa/Accra", label: "Africa/Accra (GMT)" },
  { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST)" },
  { value: "Africa/Cairo", label: "Africa/Cairo (EET)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (EST)" },
  { value: "America/Chicago", label: "America/Chicago (CST)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PST)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST)" },
];

const MONTHS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

async function fetchCompany(): Promise<Company> {
  const res = await fetch("/api/company");
  if (!res.ok) throw new Error("Failed to fetch company settings");
  return res.json();
}

async function updateCompany(data: Partial<Company>): Promise<Company> {
  const res = await fetch("/api/company", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update company settings");
  return res.json();
}

export default function CompanySettingsPage() {
  const queryClient = useQueryClient();

  const { data: company, isLoading } = useQuery({
    queryKey: ["company"],
    queryFn: fetchCompany,
  });

  const [form, setForm] = useState<Partial<Company>>({});
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  const merged = { ...company, ...form };

  const mutation = useMutation({
    mutationFn: updateCompany,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      setSuccessMessage("Company settings saved successfully.");
      setForm({});
      setTimeout(() => setSuccessMessage(""), 3000);
    },
  });

  function handleChange(field: keyof Company, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setLogoPreview(base64);
      setForm((prev) => ({ ...prev, logo: base64 }));
    };
    reader.readAsDataURL(file);
  }

  function handleSave() {
    mutation.mutate(form);
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 mt-2" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Company Settings</h1>
          <p className="text-muted-foreground mt-1">
            Manage your organization&apos;s profile and preferences
          </p>
        </div>
        <Button onClick={handleSave} disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save Changes
        </Button>
      </div>

      {successMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {successMessage}
        </div>
      )}

      {mutation.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {mutation.error?.message || "An error occurred while saving."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Company Profile */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <CardTitle>Company Profile</CardTitle>
            </div>
            <CardDescription>Basic company information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Company Name</Label>
              <Input
                id="name"
                value={merged.name ?? ""}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Acme Corporation"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="logo">Company Logo</Label>
              <div className="flex items-center gap-4">
                {(logoPreview || merged.logo) && (
                  <img
                    src={logoPreview || merged.logo || ""}
                    alt="Company logo"
                    className="h-16 w-16 rounded-lg border object-cover"
                  />
                )}
                <label
                  htmlFor="logo-upload"
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-4 py-2 text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  Upload Logo
                  <input
                    id="logo-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoChange}
                  />
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                value={merged.website ?? ""}
                onChange={(e) => handleChange("website", e.target.value)}
                placeholder="https://example.com"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={merged.email ?? ""}
                  onChange={(e) => handleChange("email", e.target.value)}
                  placeholder="info@company.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={merged.phone ?? ""}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  placeholder="+234 800 000 0000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Address */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              <CardTitle>Address</CardTitle>
            </div>
            <CardDescription>Company location details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="address">Street Address</Label>
              <Textarea
                id="address"
                value={merged.address ?? ""}
                onChange={(e) => handleChange("address", e.target.value)}
                placeholder="123 Business Avenue"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={merged.city ?? ""}
                  onChange={(e) => handleChange("city", e.target.value)}
                  placeholder="Lagos"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <Input
                  id="state"
                  value={merged.state ?? ""}
                  onChange={(e) => handleChange("state", e.target.value)}
                  placeholder="Lagos"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={merged.country ?? "Nigeria"}
                  onChange={(e) => handleChange("country", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  value={merged.postalCode ?? ""}
                  onChange={(e) => handleChange("postalCode", e.target.value)}
                  placeholder="100001"
                />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="taxId">Tax ID (TIN)</Label>
                <Input
                  id="taxId"
                  value={merged.taxId ?? ""}
                  onChange={(e) => handleChange("taxId", e.target.value)}
                  placeholder="00000000-0000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="registrationNo">Registration Number</Label>
                <Input
                  id="registrationNo"
                  value={merged.registrationNo ?? ""}
                  onChange={(e) => handleChange("registrationNo", e.target.value)}
                  placeholder="RC-000000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Brand Colors */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              <CardTitle>Brand Colors</CardTitle>
            </div>
            <CardDescription>Customize your brand appearance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="brandPrimary">Primary Color</Label>
              <div className="flex items-center gap-3">
                <input
                  id="brandPrimary"
                  type="color"
                  value={merged.brandPrimary ?? "#2563eb"}
                  onChange={(e) => handleChange("brandPrimary", e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded-md border border-input bg-transparent p-1"
                />
                <Input
                  value={merged.brandPrimary ?? "#2563eb"}
                  onChange={(e) => handleChange("brandPrimary", e.target.value)}
                  className="flex-1"
                  placeholder="#2563eb"
                />
                <div
                  className="h-10 w-20 rounded-md border"
                  style={{ backgroundColor: merged.brandPrimary ?? "#2563eb" }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="brandSecondary">Secondary Color</Label>
              <div className="flex items-center gap-3">
                <input
                  id="brandSecondary"
                  type="color"
                  value={merged.brandSecondary ?? "#1e40af"}
                  onChange={(e) => handleChange("brandSecondary", e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded-md border border-input bg-transparent p-1"
                />
                <Input
                  value={merged.brandSecondary ?? "#1e40af"}
                  onChange={(e) => handleChange("brandSecondary", e.target.value)}
                  className="flex-1"
                  placeholder="#1e40af"
                />
                <div
                  className="h-10 w-20 rounded-md border"
                  style={{ backgroundColor: merged.brandSecondary ?? "#1e40af" }}
                />
              </div>
            </div>
            <div className="mt-4 rounded-lg border p-4">
              <p className="text-sm font-medium mb-3">Preview</p>
              <div className="flex gap-3">
                <div
                  className="rounded-md px-4 py-2 text-sm text-white font-medium"
                  style={{ backgroundColor: merged.brandPrimary ?? "#2563eb" }}
                >
                  Primary Button
                </div>
                <div
                  className="rounded-md px-4 py-2 text-sm text-white font-medium"
                  style={{ backgroundColor: merged.brandSecondary ?? "#1e40af" }}
                >
                  Secondary Button
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Locale & Fiscal */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              <CardTitle>Locale &amp; Fiscal Year</CardTitle>
            </div>
            <CardDescription>Currency, timezone, and fiscal settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Currency</Label>
              <Select
                value={merged.currency ?? "NGN"}
                onValueChange={(val) => handleChange("currency", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Timezone</Label>
              <Select
                value={merged.timezone ?? "Africa/Lagos"}
                onValueChange={(val) => handleChange("timezone", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Fiscal Year Start Month</Label>
              <Select
                value={String(merged.fiscalYearStart ?? 1)}
                onValueChange={(val) => handleChange("fiscalYearStart", parseInt(val))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
