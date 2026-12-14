import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { passwordFingerprint } from "@/lib/password";
import { AdminShell } from "@/components/admin/AdminShell";
import { SessionExpired } from "@/components/admin/SessionExpired";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionUser();

  if (!session) {
    return <>{children}</>;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: { role: true },
  });
  if (
    !user ||
    !user.active ||
    !session.pv ||
    session.pv !== passwordFingerprint(user.passwordHash)
  ) {
    return <SessionExpired />;
  }

  const [unreadMessages, unreadInvestors, unreadSecurity, unreadCommunications] = await Promise.all([
    prisma.contactMessage.count({ where: { status: "NEW" } }),
    prisma.investorInquiry.count({ where: { status: "NEW" } }),
    prisma.securityAlert.count({ where: { status: "OPEN" } }).catch(() => 0),
    prisma.conversation.count({ where: { unreadForAdmin: true } }).catch(() => 0),
  ]);

  return (
    <AdminShell
      user={{ name: user.name, email: user.email, role: user.role.name, permissions: user.role.permissions }}
      unread={{
        messages: unreadMessages,
        investors: unreadInvestors,
        security: unreadSecurity,
        communications: unreadCommunications,
      }}
    >
      {children}
    </AdminShell>
  );
}