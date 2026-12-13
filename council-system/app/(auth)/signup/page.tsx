import { AuthForm } from "@/components/auth/auth-form";

export const instant = false;

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { intent } = await searchParams;
  return <AuthForm mode="signup" intent={intent === "new" ? "new" : intent === "join" ? "join" : undefined} />;
}
