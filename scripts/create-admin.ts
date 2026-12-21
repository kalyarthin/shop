import { PrismaClient, AdminRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";

const prisma = new PrismaClient();

const inputSchema = z.object({
  email: z.string().trim().email("Provide a valid email (e.g., yourname@gmail.com)"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

async function main() {
  const emailArg = process.argv[2] ?? process.env.ADMIN_EMAIL;
  const passwordArg = process.argv[3] ?? process.env.ADMIN_PASSWORD;

  const parsed = inputSchema.safeParse({ email: emailArg, password: passwordArg });
  if (!parsed.success) {
    console.error("Invalid arguments:", parsed.error.flatten().fieldErrors);
    console.error("Usage: npm run admin:create -- <email> <password>");
    process.exit(1);
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  const admin = await prisma.adminUser.upsert({
    where: { email: normalizedEmail },
    update: { passwordHash, role: AdminRole.OWNER },
    create: {
      email: normalizedEmail,
      passwordHash,
      role: AdminRole.OWNER,
    },
  });

  console.log(`Admin user ready: ${admin.email} (role: ${admin.role})`);
}

main()
  .catch((err) => {
    console.error("Failed to create admin user:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
