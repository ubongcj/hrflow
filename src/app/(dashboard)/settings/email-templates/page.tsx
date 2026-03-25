"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Mail,
  Pencil,
  Eye,
  Loader2,
  Plus,
  Search,
  Copy,
} from "lucide-react";
import type { EmailTemplate } from "@prisma/client";

interface TemplateForm {
  id?: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  isActive: boolean;
}

const TEMPLATE_PRESETS = [
  {
    name: "Welcome Email",
    subject: "Welcome to {{companyName}}, {{employeeName}}!",
    body: `Dear {{employeeName}},

Welcome to {{companyName}}! We are thrilled to have you join our team.

Your employee ID is {{employeeId}} and your start date is {{startDate}}.

Department: {{department}}
Position: {{position}}
Reporting to: {{managerName}}

Please complete your onboarding tasks at your earliest convenience.

Best regards,
{{companyName}} HR Team`,
    variables: [
      "employeeName",
      "companyName",
      "employeeId",
      "startDate",
      "department",
      "position",
      "managerName",
    ],
  },
  {
    name: "Leave Approved",
    subject: "Leave Request Approved - {{leaveType}}",
    body: `Dear {{employeeName}},

Your {{leaveType}} leave request has been approved.

Period: {{startDate}} to {{endDate}}
Total Days: {{totalDays}}
Approved by: {{approverName}}

Remaining balance: {{remainingBalance}} days

Best regards,
{{companyName}} HR Team`,
    variables: [
      "employeeName",
      "leaveType",
      "startDate",
      "endDate",
      "totalDays",
      "approverName",
      "remainingBalance",
      "companyName",
    ],
  },
  {
    name: "Leave Rejected",
    subject: "Leave Request Update - {{leaveType}}",
    body: `Dear {{employeeName}},

Your {{leaveType}} leave request for {{startDate}} to {{endDate}} has been declined.

Reason: {{rejectionReason}}

If you have questions, please contact your manager or HR.

Best regards,
{{companyName}} HR Team`,
    variables: [
      "employeeName",
      "leaveType",
      "startDate",
      "endDate",
      "rejectionReason",
      "companyName",
    ],
  },
  {
    name: "Payslip Ready",
    subject: "Your Payslip for {{payPeriod}} is Ready",
    body: `Dear {{employeeName}},

Your payslip for {{payPeriod}} is now available.

Gross Pay: {{grossPay}}
Net Pay: {{netPay}}
Pay Date: {{payDate}}

You can view and download your payslip from the HR portal.

Best regards,
{{companyName}} Payroll Team`,
    variables: [
      "employeeName",
      "payPeriod",
      "grossPay",
      "netPay",
      "payDate",
      "companyName",
    ],
  },
  {
    name: "Offer Letter",
    subject: "Job Offer - {{position}} at {{companyName}}",
    body: `Dear {{candidateName}},

We are pleased to offer you the position of {{position}} in the {{department}} department at {{companyName}}.

Salary: {{salary}}
Start Date: {{startDate}}
Work Mode: {{workMode}}

Please review the attached offer letter and respond by {{expiryDate}}.

We look forward to welcoming you to our team.

Best regards,
{{companyName}} HR Team`,
    variables: [
      "candidateName",
      "position",
      "department",
      "companyName",
      "salary",
      "startDate",
      "workMode",
      "expiryDate",
    ],
  },
  {
    name: "Interview Invite",
    subject: "Interview Invitation - {{position}} at {{companyName}}",
    body: `Dear {{candidateName}},

Thank you for your interest in the {{position}} role at {{companyName}}.

We would like to invite you for an interview.

Date: {{interviewDate}}
Time: {{interviewTime}}
Duration: {{duration}} minutes
Type: {{interviewType}}
{{#meetingLink}}
Meeting Link: {{meetingLink}}
{{/meetingLink}}
{{#location}}
Location: {{location}}
{{/location}}

Interviewer(s): {{interviewers}}

Please confirm your availability.

Best regards,
{{companyName}} Recruitment Team`,
    variables: [
      "candidateName",
      "position",
      "companyName",
      "interviewDate",
      "interviewTime",
      "duration",
      "interviewType",
      "meetingLink",
      "location",
      "interviewers",
    ],
  },
  {
    name: "Performance Review",
    subject: "Performance Review - {{reviewCycle}} {{period}}",
    body: `Dear {{employeeName}},

Your {{reviewCycle}} performance review for {{period}} has been initiated.

Reviewer: {{reviewerName}}
Due Date: {{dueDate}}

Please complete your self-assessment and submit it before the due date.

Best regards,
{{companyName}} HR Team`,
    variables: [
      "employeeName",
      "reviewCycle",
      "period",
      "reviewerName",
      "dueDate",
      "companyName",
    ],
  },
  {
    name: "Birthday Greeting",
    subject: "Happy Birthday, {{employeeName}}! 🎂",
    body: `Dear {{employeeName}},

Wishing you a wonderful birthday from everyone at {{companyName}}!

May this special day bring you joy and happiness.

Warm regards,
{{companyName}} Team`,
    variables: ["employeeName", "companyName"],
  },
  {
    name: "Work Anniversary",
    subject: "Congratulations on Your {{years}}-Year Anniversary!",
    body: `Dear {{employeeName}},

Happy {{years}}-year work anniversary at {{companyName}}!

Thank you for your dedication and contribution to our team. Your hard work is truly appreciated.

Best regards,
{{companyName}} HR Team`,
    variables: ["employeeName", "years", "companyName"],
  },
  {
    name: "Training Assignment",
    subject: "New Training Assigned: {{trainingTitle}}",
    body: `Dear {{employeeName}},

You have been assigned a new training program.

Training: {{trainingTitle}}
Provider: {{provider}}
Duration: {{duration}}
Due Date: {{dueDate}}
{{#isRequired}}
This training is mandatory.
{{/isRequired}}

Please complete it before the due date.

Best regards,
{{companyName}} HR Team`,
    variables: [
      "employeeName",
      "trainingTitle",
      "provider",
      "duration",
      "dueDate",
      "isRequired",
      "companyName",
    ],
  },
];

async function fetchTemplates(): Promise<EmailTemplate[]> {
  const res = await fetch("/api/settings/email-templates");
  if (!res.ok) throw new Error("Failed to fetch email templates");
  return res.json();
}

async function saveTemplate(data: TemplateForm): Promise<EmailTemplate> {
  const method = data.id ? "PUT" : "POST";
  const url = data.id
    ? `/api/settings/email-templates/${data.id}`
    : "/api/settings/email-templates";
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save email template");
  return res.json();
}

async function toggleTemplate(id: string, isActive: boolean): Promise<EmailTemplate> {
  const res = await fetch(`/api/settings/email-templates/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) throw new Error("Failed to toggle template");
  return res.json();
}

export default function EmailTemplatesPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<TemplateForm>({
    name: "",
    subject: "",
    body: "",
    variables: [],
    isActive: true,
  });

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["email-templates"],
    queryFn: fetchTemplates,
  });

  const saveMutation = useMutation({
    mutationFn: saveTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-templates"] });
      setDialogOpen(false);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleTemplate(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-templates"] });
    },
  });

  const allTemplates = [
    ...templates,
    ...TEMPLATE_PRESETS.filter(
      (preset) => !templates.some((t) => t.name === preset.name)
    ).map((preset, i) => ({
      id: `preset-${i}`,
      companyId: "",
      name: preset.name,
      subject: preset.subject,
      body: preset.body,
      variables: preset.variables,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
  ];

  const filtered = allTemplates.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.subject.toLowerCase().includes(search.toLowerCase())
  );

  function openEdit(template: (typeof allTemplates)[0]) {
    setForm({
      id: template.id.startsWith("preset-") ? undefined : template.id,
      name: template.name,
      subject: template.subject,
      body: template.body,
      variables: (template.variables as string[]) ?? [],
      isActive: template.isActive,
    });
    setPreviewMode(false);
    setDialogOpen(true);
  }

  function openCreate() {
    setForm({
      name: "",
      subject: "",
      body: "",
      variables: [],
      isActive: true,
    });
    setPreviewMode(false);
    setDialogOpen(true);
  }

  function handleSave() {
    saveMutation.mutate(form);
  }

  function copyVariable(variable: string) {
    navigator.clipboard.writeText(`{{${variable}}}`);
  }

  function renderPreview(text: string) {
    return text.replace(/\{\{(\w+)\}\}/g, (_, v) => {
      const samples: Record<string, string> = {
        employeeName: "John Doe",
        companyName: "Acme Corp",
        employeeId: "EMP-20260101-1234",
        startDate: "April 1, 2026",
        endDate: "April 5, 2026",
        department: "Engineering",
        position: "Software Engineer",
        managerName: "Jane Smith",
        leaveType: "Annual Leave",
        totalDays: "5",
        approverName: "Jane Smith",
        remainingBalance: "15",
        payPeriod: "March 2026",
        grossPay: "NGN 850,000.00",
        netPay: "NGN 650,000.00",
        payDate: "March 25, 2026",
        candidateName: "Alex Johnson",
        salary: "NGN 500,000.00",
        workMode: "Hybrid",
        expiryDate: "April 10, 2026",
        interviewDate: "March 28, 2026",
        interviewTime: "10:00 AM",
        duration: "60",
        interviewType: "Technical",
        meetingLink: "https://meet.google.com/abc-defg-hij",
        location: "Head Office, Lagos",
        interviewers: "Jane Smith, Bob Wilson",
        reviewCycle: "Annual",
        period: "2025",
        reviewerName: "Jane Smith",
        dueDate: "April 15, 2026",
        years: "3",
        trainingTitle: "Advanced React Patterns",
        provider: "Udemy",
        isRequired: "true",
        rejectionReason: "Insufficient team coverage during the requested period",
      };
      return `<span class="rounded bg-primary/10 px-1 text-primary font-medium">${samples[v] || v}</span>`;
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Email Templates</h1>
          <p className="text-muted-foreground mt-1">
            Customize automated email notifications and communications
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          New Template
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search templates..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((template) => (
          <Card
            key={template.id}
            className="cursor-pointer transition-all hover:shadow-md hover:border-primary/30"
            onClick={() => openEdit(template)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <CardTitle className="text-sm">{template.name}</CardTitle>
                </div>
                <Badge
                  variant={template.isActive ? "success" : "secondary"}
                  className="text-xs"
                >
                  {template.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground line-clamp-1 mb-2">
                <span className="font-medium">Subject:</span> {template.subject}
              </p>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {template.body.slice(0, 120)}...
              </p>
              {template.variables && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {(template.variables as string[]).slice(0, 4).map((v) => (
                    <span
                      key={v}
                      className="inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {`{{${v}}}`}
                    </span>
                  ))}
                  {(template.variables as string[]).length > 4 && (
                    <span className="inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      +{(template.variables as string[]).length - 4} more
                    </span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No templates found matching your search.
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {form.id ? "Edit Template" : "Create Email Template"}
            </DialogTitle>
            <DialogDescription>
              Customize the email content using variable placeholders.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={previewMode ? "preview" : "edit"}
            onValueChange={(v) => setPreviewMode(v === "preview")}
          >
            <TabsList className="w-full">
              <TabsTrigger value="edit" className="flex-1">
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit
              </TabsTrigger>
              <TabsTrigger value="preview" className="flex-1">
                <Eye className="mr-2 h-3.5 w-3.5" />
                Preview
              </TabsTrigger>
            </TabsList>

            <TabsContent value="edit" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="templateName">Template Name</Label>
                <Input
                  id="templateName"
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Welcome Email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subject">Subject Line</Label>
                <Input
                  id="subject"
                  value={form.subject}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, subject: e.target.value }))
                  }
                  placeholder="e.g. Welcome to {{companyName}}"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="body">Email Body</Label>
                <Textarea
                  id="body"
                  value={form.body}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, body: e.target.value }))
                  }
                  rows={12}
                  placeholder="Write your email content here..."
                  className="font-mono text-xs"
                />
              </div>

              {form.variables.length > 0 && (
                <div className="space-y-2">
                  <Label>Available Variables (click to copy)</Label>
                  <div className="flex flex-wrap gap-2">
                    {form.variables.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => copyVariable(v)}
                        className="inline-flex items-center gap-1 rounded-md border bg-muted px-2 py-1 text-xs font-mono hover:bg-muted/80 transition-colors"
                      >
                        <Copy className="h-3 w-3" />
                        {`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">Template Active</p>
                  <p className="text-xs text-muted-foreground">
                    Inactive templates will not be sent
                  </p>
                </div>
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(checked) =>
                    setForm((f) => ({ ...f, isActive: checked }))
                  }
                />
              </div>
            </TabsContent>

            <TabsContent value="preview" className="mt-4">
              <div className="rounded-lg border bg-white dark:bg-gray-950 p-6 space-y-4">
                <div className="border-b pb-3">
                  <p className="text-xs text-muted-foreground">Subject</p>
                  <p
                    className="font-medium mt-1"
                    dangerouslySetInnerHTML={{
                      __html: renderPreview(form.subject),
                    }}
                  />
                </div>
                <div
                  className="text-sm whitespace-pre-wrap leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: renderPreview(form.body),
                  }}
                />
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {form.id ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
