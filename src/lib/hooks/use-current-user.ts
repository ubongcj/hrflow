import { useSession } from "next-auth/react";
import { useAuthStore, type SessionUser } from "@/lib/stores/auth-store";
import { useEffect } from "react";

interface UseCurrentUserReturn {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  status: "loading" | "authenticated" | "unauthenticated";
}

export function useCurrentUser(): UseCurrentUserReturn {
  const { data: session, status } = useSession();
  const { user, isAuthenticated, setUser, setLoading } = useAuthStore();

  useEffect(() => {
    if (status === "loading") {
      setLoading(true);
      return;
    }

    if (status === "authenticated" && session?.user) {
      const sessionUser: SessionUser = {
        id: (session.user as Record<string, unknown>).id as string,
        email: session.user.email ?? "",
        firstName:
          (session.user as Record<string, unknown>).firstName as string ??
          session.user.name?.split(" ")[0] ??
          "",
        lastName:
          (session.user as Record<string, unknown>).lastName as string ??
          session.user.name?.split(" ").slice(1).join(" ") ??
          "",
        role: (session.user as Record<string, unknown>).role as string ?? "EMPLOYEE",
        avatar: session.user.image ?? null,
        employeeId:
          ((session.user as Record<string, unknown>).employeeId as string) ?? null,
      };
      setUser(sessionUser);
    } else {
      setUser(null);
    }
  }, [session, status, setUser, setLoading]);

  return {
    user,
    isAuthenticated,
    isLoading: status === "loading",
    status,
  };
}
