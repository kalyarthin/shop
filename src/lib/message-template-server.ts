import { promises as fs } from "fs";
import path from "path";
import { z } from "zod";
import {
  buildPaymentReceivedMessage,
  DEFAULT_CONFIRMATION_BLOCKS,
  findStaticOrderReferences,
  MessageTemplateBlock,
  renderConfirmationMessage,
} from "./message-template";
import { AppError } from "./errors";
import { formatMmk } from "./format";
import { prisma } from "./prisma";

const TEMPLATE_FILE_PATH = path.resolve(process.cwd(), ".data/confirmation-template.json");

export const templateBlockSchema = z.object({
  id: z.string().trim().min(1).max(64),
  type: z.enum(["heading", "paragraph", "payment_box", "divider", "footer_note"]),
  label: z.string().trim().min(1).max(80),
  content: z.string().max(1000),
  enabled: z.boolean(),
});

export const saveTemplateSchema = z.object({
  blocks: z.array(templateBlockSchema).min(1, "At least one block is required").max(20),
});

/** Reads the saved confirmation message template blocks, falling back to defaults. */
export async function readSavedConfirmationBlocks(): Promise<MessageTemplateBlock[]> {
  try {
    const raw = await fs.readFile(TEMPLATE_FILE_PATH, "utf-8");
    const parsed = saveTemplateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      return parsed.data.blocks;
    }
  } catch {
    // Fallback to default blocks when no custom template has been saved yet
  }
  return DEFAULT_CONFIRMATION_BLOCKS;
}

/** Persists validated confirmation message template blocks to disk. */
export async function saveConfirmationBlocks(
  blocks: MessageTemplateBlock[]
): Promise<MessageTemplateBlock[]> {
  const staticOrders = findStaticOrderReferences(blocks);
  if (staticOrders.length > 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Template cannot contain hardcoded order codes (${staticOrders.join(", ")}). Use {{order_id}}, {{customer_name}}, and {{total_amount}} placeholders instead.`,
      400
    );
  }
  await fs.mkdir(path.dirname(TEMPLATE_FILE_PATH), { recursive: true });
  await fs.writeFile(
    TEMPLATE_FILE_PATH,
    JSON.stringify({ blocks, updatedAt: new Date().toISOString() }, null, 2),
    "utf-8"
  );
  return blocks;
}

export interface ActivePaymentAccountDto {
  id: string;
  provider: string;
  accountName: string;
  phoneNumber: string;
  qrImageUrl: string | null;
  note: string | null;
}

/** Fetches active payment accounts configured by admin. */
export async function getActivePaymentAccounts(): Promise<ActivePaymentAccountDto[]> {
  return prisma.paymentMethodConfig.findMany({
    where: { isActive: true },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      provider: true,
      accountName: true,
      phoneNumber: true,
      qrImageUrl: true,
      note: true,
    },
  });
}

/** Renders the store confirmation message for an order using saved blocks and active payment accounts. */
export async function renderConfirmationMessageForOrder(
  order: {
    orderCode: string;
    customerName: string;
    totalMmk: number;
    paymentMethod: string;
    township: string;
    region: string;
  },
  preloadedAccounts?: ActivePaymentAccountDto[]
): Promise<string> {
  const [blocks, activeAccounts] = await Promise.all([
    readSavedConfirmationBlocks(),
    preloadedAccounts ? Promise.resolve(preloadedAccounts) : getActivePaymentAccounts(),
  ]);
  const matchedAccount =
    activeAccounts.find((m) => m.provider.toUpperCase() === order.paymentMethod.toUpperCase()) ??
    activeAccounts.find((m) => m.provider.toUpperCase().includes("KBZ")) ??
    activeAccounts[0];

  return renderConfirmationMessage(blocks, {
    orderId: order.orderCode,
    customerName: order.customerName,
    totalAmount: formatMmk(order.totalMmk),
    kpayName: matchedAccount?.accountName ?? "Kalyar Studio",
    kpayNumber: matchedAccount?.phoneNumber ?? "—",
    paymentMethod: order.paymentMethod,
    deliveryAddress: `${order.township}, ${order.region}`,
  });
}

export { buildPaymentReceivedMessage };
