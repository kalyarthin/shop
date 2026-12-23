import { prisma } from "./prisma";

export const ACTIVITY_ACTIONS = [
  "USER_REGISTERED",
  "USER_LOGIN",
  "USER_LOGOUT",
  "ORDER_PLACED",
  "ORDER_CONFIRMATION_VIEWED",
  "PAYMENT_SLIP_UPLOADED",
  "NOTE_SENT",
  "DUPLICATE_SLIP_BLOCKED",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export interface LogActivityInput {
  userId?: string | null;
  orderCode?: string | null;
  action: ActivityAction;
  details: string;
  ipAddress?: string | null;
}

/**
 * Records a client-side audit trail event into `activity_logs`.
 * Best-effort: logs errors without interrupting the primary user request.
 */
export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: input.userId?.trim() || null,
        orderCode: input.orderCode?.trim().toUpperCase() || null,
        action: input.action,
        details: input.details.slice(0, 1000),
        ipAddress: input.ipAddress?.trim() || null,
      },
    });
  } catch (err) {
    console.error("[ActivityLog] Failed to record activity:", err);
  }
}
