import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOptionalCustomer } from "@/lib/customer-auth";

export async function GET() {
  try {
    const session = await getOptionalCustomer();
    if (!session) {
      return NextResponse.json({ customer: null });
    }

    const customer = await prisma.customerUser.findUnique({
      where: { id: session.customerId },
      select: { id: true, name: true, email: true, phone: true, avatarUrl: true },
    });

    return NextResponse.json({ customer: customer ?? null });
  } catch {
    return NextResponse.json({ customer: null });
  }
}
