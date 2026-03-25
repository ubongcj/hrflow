export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DashboardLayout } from "@/components/layout/dashboard-layout";

export default async function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const user = {
    name: session.user.name || "User",
    email: session.user.email || "",
    image: session.user.image || undefined,
    initials: session.user.name
      ? session.user.name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2)
      : "U",
    role: (session.user as { role?: string }).role as
      | "admin"
      | "hr_manager"
      | "manager"
      | "employee"
      | undefined,
  };

  return <DashboardLayout user={user}>{children}</DashboardLayout>;
}
