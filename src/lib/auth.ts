import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import type { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      role: Role;
    };
  }

  interface User {
    role: Role;
    isActive: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: Role;
    userId: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db) as any,
  session: { strategy: "jwt" },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),

    Resend({
      apiKey: process.env.RESEND_API_KEY!,
      from: process.env.EMAIL_FROM || "HRFlow <noreply@hrflow.com>",
    }),

    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email as string;
        const password = credentials.password as string;

        const user = await db.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user || !user.password) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
          return null;
        }

        if (!user.isActive) {
          throw new Error("Account is deactivated. Please contact your administrator.");
        }

        // Extract IP from request headers
        const forwarded = request?.headers?.get?.("x-forwarded-for");
        const ip = forwarded
          ? (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "unknown")
          : "unknown";

        await db.user.update({
          where: { id: user.id },
          data: {
            lastLoginAt: new Date(),
            lastLoginIp: ip,
          },
        });

        return {
          id: user.id,
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          image: user.avatar,
          role: user.role,
          isActive: user.isActive,
        };
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account }) {
      // For OAuth/email providers, check isActive from DB
      if (account?.provider !== "credentials") {
        if (!user.email) return false;

        const dbUser = await db.user.findUnique({
          where: { email: user.email.toLowerCase() },
        });

        if (dbUser && !dbUser.isActive) {
          return false;
        }
      }

      return true;
    },

    async jwt({ token, user, account, trigger }) {
      if (user) {
        token.userId = user.id as string;
        token.role = (user as { role: Role }).role;
      }

      // On sign-in via OAuth/email, fetch role from DB if not already set
      if (account && account.provider !== "credentials" && token.email) {
        const dbUser = await db.user.findUnique({
          where: { email: token.email.toLowerCase() },
        });

        if (dbUser) {
          token.userId = dbUser.id;
          token.role = dbUser.role;
        }
      }

      // Refresh role from DB on token refresh
      if (trigger === "update" && token.userId) {
        const dbUser = await db.user.findUnique({
          where: { id: token.userId },
        });

        if (dbUser) {
          token.role = dbUser.role;
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user.id = token.userId;
        session.user.role = token.role;
      }
      return session;
    },
  },

  events: {
    async signIn({ user, account }) {
      // Update lastLoginAt for OAuth providers
      if (account?.provider !== "credentials" && user.id) {
        await db.user.update({
          where: { id: user.id },
          data: {
            lastLoginAt: new Date(),
          },
        });
      }
    },
  },
});
