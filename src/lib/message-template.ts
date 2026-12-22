import { formatMmk } from "./format";

export type TemplateBlockType = "heading" | "paragraph" | "payment_box" | "divider" | "footer_note";

export interface MessageTemplateBlock {
  id: string;
  type: TemplateBlockType;
  label: string;
  content: string;
  enabled: boolean;
}

export interface DynamicTagMeta {
  tag: string;
  label: string;
  sample: string;
}

export const DYNAMIC_TEMPLATE_TAGS: DynamicTagMeta[] = [
  { tag: "{{order_id}}", label: "Order ID", sample: "SHP-2026-482910" },
  { tag: "{{customer_name}}", label: "Customer Name", sample: "Su Su" },
  { tag: "{{total_amount}}", label: "Total Amount", sample: "48,500 Ks" },
  { tag: "{{kpay_name}}", label: "KPay Account Name", sample: "Kalyar Studio Official" },
  { tag: "{{kpay_number}}", label: "KPay Phone Number", sample: "09791234567" },
  { tag: "{{payment_method}}", label: "Payment Method", sample: "KBZPAY" },
  { tag: "{{delivery_address}}", label: "Delivery Address", sample: "Sanchaung, Yangon" },
];

export const DEFAULT_CONFIRMATION_BLOCKS: MessageTemplateBlock[] = [
  {
    id: "blk-heading",
    type: "heading",
    label: "Greeting & Order Header",
    content: "✨ KALYAR STUDIO — Order Confirmed ({{order_id}})",
    enabled: true,
  },
  {
    id: "blk-intro",
    type: "paragraph",
    label: "Customer Greeting",
    content:
      "မင်္ဂလာပါ {{customer_name}} ခင်ဗျာ/ရှင့်။ လူကြီးမင်း၏ အော်ဒါ {{order_id}} ကို အတည်ပြုပြီးပါပြီ။",
    enabled: true,
  },
  {
    id: "blk-payment",
    type: "payment_box",
    label: "Payment Summary",
    content:
      "💳 စုစုပေါင်းကျသင့်ငွေ: {{total_amount}}\n📲 ငွေပေးချေမှု: {{payment_method}} ({{kpay_name}} - {{kpay_number}})",
    enabled: true,
  },
  {
    id: "blk-divider",
    type: "divider",
    label: "Divider Line",
    content: "────────────────────",
    enabled: true,
  },
  {
    id: "blk-footer",
    type: "footer_note",
    label: "Delivery & Thank You Note",
    content:
      "📦 ပို့ဆောင်မည့်လိပ်စာ: {{delivery_address}}\nပစ္စည်းပို့ဆောင်ပေးမည့်အချိန်ကို ထပ်မံအကြောင်းကြားပေးပါမည်။ ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်။",
    enabled: true,
  },
];

export interface RenderMessageContext {
  orderId: string;
  customerName: string;
  totalAmount: string;
  kpayName: string;
  kpayNumber: string;
  paymentMethod: string;
  deliveryAddress: string;
}

export function renderConfirmationMessage(
  blocks: MessageTemplateBlock[],
  ctx: RenderMessageContext
): string {
  const replacements: Record<string, string> = {
    "{{order_id}}": ctx.orderId,
    "{{customer_name}}": ctx.customerName,
    "{{total_amount}}": ctx.totalAmount,
    "{{kpay_name}}": ctx.kpayName,
    "{{kpay_number}}": ctx.kpayNumber,
    "{{payment_method}}": ctx.paymentMethod,
    "{{delivery_address}}": ctx.deliveryAddress,
  };

  return blocks
    .filter((b) => b.enabled)
    .map((b) => {
      if (b.type === "divider") {
        return b.content.trim() || "────────────────────";
      }
      let text = b.content;
      for (const [token, value] of Object.entries(replacements)) {
        text = text.split(token).join(value);
      }
      return text.trim();
    })
    .filter(Boolean)
    .join("\n\n");
}

const STATIC_ORDER_CODE_RE = /\bSHP-\d{4}-\d{6}\b/gi;

/**
 * Returns any hardcoded order codes (e.g. SHP-2026-123456) found in template blocks
 * so the builder can enforce dynamic {{order_id}} placeholders instead.
 */
export function findStaticOrderReferences(blocks: MessageTemplateBlock[]): string[] {
  const matches = new Set<string>();
  for (const block of blocks) {
    const found = block.content.match(STATIC_ORDER_CODE_RE);
    if (found) {
      for (const code of found) {
        matches.add(code.toUpperCase());
      }
    }
  }
  return Array.from(matches);
}

export interface PaymentReceivedOrderItem {
  productNameSnapshot: string;
  variantLabelSnapshot: string;
  unitPriceMmk: number;
  quantity: number;
}

/** Builds the automated payment-received message including ordered product items, prices, and ID. */
export function buildPaymentReceivedMessage(order: {
  orderCode: string;
  customerName: string;
  totalMmk: number;
  items?: PaymentReceivedOrderItem[];
}): string {
  const itemsText =
    order.items && order.items.length > 0
      ? `\n\n📦 ဝယ်ယူထားသော ကုန်ပစ္စည်းစာရင်း:\n${order.items
          .map(
            (item, idx) =>
              `${idx + 1}. ${item.productNameSnapshot} (${item.variantLabelSnapshot}) × ${item.quantity} — ${formatMmk(item.unitPriceMmk * item.quantity)}`
          )
          .join("\n")}`
      : "";

  return `✅ ငွေလွှဲလက်ခံရရှိပါပြီ (${order.orderCode})\n\nမင်္ဂလာပါ ${order.customerName} ခင်ဗျာ/ရှင့်။ လူကြီးမင်း၏ အော်ဒါ ${order.orderCode} (${formatMmk(order.totalMmk)}) အတွက် ငွေလွှဲပေးချေမှု အောင်မြင်စွာ လက်ခံရရှိပြီး ဖြစ်ပါသည်။${itemsText}\n\nပစ္စည်းပို့ဆောင်ပေးရန် ဆက်လက်ဆောင်ရွက်ပေးနေပြီး၊ ပို့ဆောင်မည့် ရက်စွဲ၊ အချိန် နှင့် ကားလိုင်း (Delivery) အချက်အလက်များ ကို မကြာမီ ပြန်လည်အကြောင်းကြားပေးပါမည်။ ဝယ်ယူအားပေးမှုအတွက် အထူးကျေးဇူးတင်ပါသည်။`;
}
