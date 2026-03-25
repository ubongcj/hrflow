"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Puzzle,
  Loader2,
  Plug,
  Unplug,
  Settings2,
  ExternalLink,
} from "lucide-react";
import type { Integration } from "@prisma/client";

interface IntegrationConfig {
  name: string;
  type: string;
  description: string;
  icon: string;
  color: string;
  website: string;
  fields: { key: string; label: string; type: string; required: boolean }[];
}

const INTEGRATIONS: IntegrationConfig[] = [
  {
    name: "Paystack",
    type: "payment",
    description:
      "Process salary disbursements and handle payment transactions through Paystack.",
    icon: "P",
    color: "bg-blue-500",
    website: "https://paystack.com",
    fields: [
      { key: "apiKey", label: "Public Key", type: "text", required: true },
      { key: "secretKey", label: "Secret Key", type: "password", required: true },
    ],
  },
  {
    name: "Flutterwave",
    type: "payment",
    description:
      "Alternative payment processor for bulk salary disbursements across Africa.",
    icon: "F",
    color: "bg-orange-500",
    website: "https://flutterwave.com",
    fields: [
      { key: "apiKey", label: "Public Key", type: "text", required: true },
      { key: "secretKey", label: "Secret Key", type: "password", required: true },
    ],
  },
  {
    name: "Google Calendar",
    type: "calendar",
    description:
      "Sync interviews, meetings, and leave schedules with Google Calendar.",
    icon: "G",
    color: "bg-red-500",
    website: "https://calendar.google.com",
    fields: [
      { key: "apiKey", label: "API Key", type: "text", required: true },
      { key: "calendarId", label: "Calendar ID", type: "text", required: false },
    ],
  },
  {
    name: "Slack",
    type: "messaging",
    description:
      "Send HR notifications, leave approvals, and announcements to Slack channels.",
    icon: "S",
    color: "bg-purple-500",
    website: "https://slack.com",
    fields: [
      { key: "apiKey", label: "Bot Token", type: "password", required: true },
      { key: "webhookUrl", label: "Webhook URL", type: "text", required: false },
      { key: "defaultChannel", label: "Default Channel", type: "text", required: false },
    ],
  },
  {
    name: "Microsoft Teams",
    type: "messaging",
    description:
      "Integrate with Microsoft Teams for notifications and meeting scheduling.",
    icon: "T",
    color: "bg-indigo-500",
    website: "https://teams.microsoft.com",
    fields: [
      { key: "apiKey", label: "App ID", type: "text", required: true },
      { key: "secretKey", label: "App Secret", type: "password", required: true },
      { key: "tenantId", label: "Tenant ID", type: "text", required: true },
    ],
  },
];

interface IntegrationForm {
  name: string;
  type: string;
  apiKey: string;
  secretKey: string;
  config: Record<string, string>;
  isActive: boolean;
}

async function fetchIntegrations(): Promise<Integration[]> {
  const res = await fetch("/api/settings/integrations");
  if (!res.ok) throw new Error("Failed to fetch integrations");
  return res.json();
}

async function saveIntegration(data: IntegrationForm): Promise<Integration> {
  const res = await fetch("/api/settings/integrations", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save integration");
  return res.json();
}

async function disconnectIntegration(name: string): Promise<void> {
  const res = await fetch(`/api/settings/integrations/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to disconnect integration");
}

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] =
    useState<IntegrationConfig | null>(null);
  const [form, setForm] = useState<IntegrationForm>({
    name: "",
    type: "",
    apiKey: "",
    secretKey: "",
    config: {},
    isActive: true,
  });
  const [advancedJson, setAdvancedJson] = useState("{}");

  const { data: savedIntegrations = [], isLoading } = useQuery({
    queryKey: ["integrations"],
    queryFn: fetchIntegrations,
  });

  const saveMutation = useMutation({
    mutationFn: saveIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      setDialogOpen(false);
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: disconnectIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
  });

  function getStatus(name: string): Integration | undefined {
    return savedIntegrations.find((i) => i.name === name);
  }

  function openConfigure(config: IntegrationConfig) {
    const existing = getStatus(config.name);
    setSelectedIntegration(config);
    setForm({
      name: config.name,
      type: config.type,
      apiKey: existing?.apiKey ?? "",
      secretKey: existing?.secretKey ?? "",
      config: (existing?.config as Record<string, string>) ?? {},
      isActive: existing?.isActive ?? true,
    });
    setAdvancedJson(
      existing?.config ? JSON.stringify(existing.config, null, 2) : "{}"
    );
    setAdvancedOpen(false);
    setDialogOpen(true);
  }

  function handleSave() {
    let config = form.config;
    if (advancedOpen) {
      try {
        config = JSON.parse(advancedJson);
      } catch {
        return;
      }
    }
    saveMutation.mutate({ ...form, config });
  }

  function handleDisconnect(name: string) {
    disconnectMutation.mutate(name);
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Integrations</h1>
        <p className="text-muted-foreground mt-1">
          Connect third-party services to enhance your HR workflow
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {INTEGRATIONS.map((integration) => {
          const status = getStatus(integration.name);
          const isConnected = status?.isActive ?? false;

          return (
            <Card key={integration.name} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg text-white font-bold text-sm ${integration.color}`}
                    >
                      {integration.icon}
                    </div>
                    <div>
                      <CardTitle className="text-base">{integration.name}</CardTitle>
                      <p className="text-xs text-muted-foreground capitalize">
                        {integration.type}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        isConnected ? "bg-emerald-500" : "bg-gray-300 dark:bg-gray-600"
                      }`}
                    />
                    <Badge
                      variant={isConnected ? "success" : "secondary"}
                      className="text-xs"
                    >
                      {isConnected ? "Connected" : "Disconnected"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {integration.description}
                </p>
              </CardContent>
              <div className="flex items-center gap-2 p-6 pt-0">
                <Button
                  variant={isConnected ? "outline" : "default"}
                  size="sm"
                  className="flex-1"
                  onClick={() => openConfigure(integration)}
                >
                  {isConnected ? (
                    <>
                      <Settings2 className="mr-2 h-3.5 w-3.5" />
                      Configure
                    </>
                  ) : (
                    <>
                      <Plug className="mr-2 h-3.5 w-3.5" />
                      Connect
                    </>
                  )}
                </Button>
                {isConnected && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDisconnect(integration.name)}
                    disabled={disconnectMutation.isPending}
                  >
                    <Unplug className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                )}
                <Button variant="ghost" size="sm" asChild>
                  <a
                    href={integration.website}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Puzzle className="h-5 w-5 text-primary" />
              Configure {selectedIntegration?.name}
            </DialogTitle>
            <DialogDescription>
              Enter the API credentials for {selectedIntegration?.name} integration.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {selectedIntegration?.fields.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>
                  {field.label}
                  {field.required && (
                    <span className="text-destructive ml-1">*</span>
                  )}
                </Label>
                <Input
                  id={field.key}
                  type={field.type}
                  value={
                    field.key === "apiKey"
                      ? form.apiKey
                      : field.key === "secretKey"
                        ? form.secretKey
                        : form.config[field.key] ?? ""
                  }
                  onChange={(e) => {
                    if (field.key === "apiKey") {
                      setForm((f) => ({ ...f, apiKey: e.target.value }));
                    } else if (field.key === "secretKey") {
                      setForm((f) => ({ ...f, secretKey: e.target.value }));
                    } else {
                      setForm((f) => ({
                        ...f,
                        config: { ...f.config, [field.key]: e.target.value },
                      }));
                    }
                  }}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                />
              </div>
            ))}

            <div className="border-t pt-4">
              <button
                type="button"
                onClick={() => setAdvancedOpen(!advancedOpen)}
                className="text-sm font-medium text-primary hover:underline"
              >
                {advancedOpen ? "Hide" : "Show"} Advanced Configuration
              </button>

              {advancedOpen && (
                <div className="mt-3 space-y-2">
                  <Label>Configuration JSON</Label>
                  <Textarea
                    value={advancedJson}
                    onChange={(e) => setAdvancedJson(e.target.value)}
                    rows={8}
                    className="font-mono text-xs"
                    placeholder='{"key": "value"}'
                  />
                  <p className="text-xs text-muted-foreground">
                    Advanced settings in JSON format. Be careful when modifying.
                  </p>
                </div>
              )}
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
              Save Configuration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
