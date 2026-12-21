import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/admin/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot Password — Admin" };

export default function Page() {
  return <ForgotPasswordForm />;
}
