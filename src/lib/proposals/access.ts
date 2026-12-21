import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { userHasPermission } from "@/lib/permissions";

export async function requireProposalAccess() {
  const session = await getSessionUser();
  if (!session) redirect("/admin/login");

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { role: true },
  });
  if (!user || !user.active) redirect("/admin/login");
  if (!userHasPermission(user.role.name, "proposals.manage", user.role.permissions)) {
    redirect("/admin");
  }
  return user;
}
