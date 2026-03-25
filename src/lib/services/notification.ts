import { db } from "@/lib/db";
import type { NotificationType } from "@prisma/client";
import { sendEmail } from "@/lib/email";

/**
 * Create an in-app notification for a user.
 *
 * @param userId  - The ID of the user to notify.
 * @param type    - The notification type (enum from Prisma).
 * @param title   - Short title for the notification.
 * @param message - Body text of the notification.
 * @param link    - Optional deep link within the app.
 * @returns The created notification record.
 */
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  link?: string | null
) {
  const notification = await db.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      link: link ?? null,
    },
  });

  return notification;
}

/**
 * Create notifications for multiple users at once.
 */
export async function createBulkNotifications(
  userIds: string[],
  type: NotificationType,
  title: string,
  message: string,
  link?: string | null
) {
  const data = userIds.map((userId) => ({
    userId,
    type,
    title,
    message,
    link: link ?? null,
  }));

  const result = await db.notification.createMany({ data });
  return result;
}

/**
 * Mark a single notification as read.
 */
export async function markNotificationAsRead(notificationId: string) {
  return db.notification.update({
    where: { id: notificationId },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

/**
 * Mark all notifications for a user as read.
 */
export async function markAllNotificationsAsRead(userId: string) {
  return db.notification.updateMany({
    where: { userId, read: false },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

/**
 * Get unread notification count for a user.
 */
export async function getUnreadCount(userId: string): Promise<number> {
  return db.notification.count({
    where: { userId, read: false },
  });
}

/**
 * Send an email notification using Resend.
 *
 * @param to      - Recipient email address.
 * @param subject - Email subject line.
 * @param body    - HTML body of the email.
 * @returns The Resend API response or null on failure.
 */
export async function sendEmailNotification(
  to: string,
  subject: string,
  body: string
): Promise<{ id: string } | null> {
  try {
    const result = await sendEmail({
      to,
      subject,
      html: body,
    });
    return result;
  } catch (error) {
    console.error("[NotificationService] Failed to send email notification:", error);
    return null;
  }
}

/**
 * Create an in-app notification AND send an email notification simultaneously.
 */
export async function notifyUser(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  options?: {
    link?: string;
    email?: string;
    emailSubject?: string;
    emailBody?: string;
  }
) {
  const promises: Promise<unknown>[] = [
    createNotification(userId, type, title, message, options?.link),
  ];

  if (options?.email) {
    promises.push(
      sendEmailNotification(
        options.email,
        options.emailSubject ?? title,
        options.emailBody ?? message
      )
    );
  }

  const results = await Promise.allSettled(promises);
  return results;
}
