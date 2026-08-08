"use server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";

export async function getAuditLogs() {
  const user = await requireSession();
  
  return prisma.auditEvent.findMany({
    where: { actorId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 100
  });
}
