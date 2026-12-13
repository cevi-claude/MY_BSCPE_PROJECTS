import Link from "next/link";
import { Suspense } from "react";
import { Building2, ChevronRight, UsersRound, type LucideIcon } from "lucide-react";
import { LoginNotice } from "@/components/auth/login-notice";
import { SignInSection } from "@/components/auth/sign-in-section";

// Both choices make an account; the difference is what happens after. A confirmed email on a council's
// member list (or invite) is linked to that council by the database; anyone else lands on Setup.
const CHOICES: { href: string; icon: LucideIcon; title: string; sub: string }[] = [
  {
    href: "/signup?intent=new",
    icon: Building2,
    title: "Create an account for a new council",
    sub: "For the officer starting the system for their SSG or department council. You'll be its admin.",
  },
  {
    href: "/signup?intent=join",
    icon: UsersRound,
    title: "Join a student council or department",
    sub: "For students and officers whose council already uses the system. Sign up with the email on its member list.",
  },
];

export default function LoginPage() {
  return (
    <>
      {/* Reads ?notice= on the client, so the page itself stays static. */}
      <Suspense fallback={null}>
        <LoginNotice />
      </Suspense>
      <nav aria-label="Get started" className="grid w-full max-w-[400px] gap-3">
        {CHOICES.map(({ href, icon: Icon, title, sub }) => (
          <Link key={href} href={href} className="flex items-center gap-3.5 rounded-card bg-card p-4 shadow-card ring-1 ring-border hover:ring-primary">
            <span className="grid size-12 flex-none place-items-center rounded-[14px] bg-brand-soft text-brand-strong">
              <Icon className="size-6" aria-hidden />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-base leading-snug font-bold">{title}</span>
              <span className="text-[13px] text-muted-foreground">{sub}</span>
            </span>
            <ChevronRight className="size-5 flex-none text-faint" aria-hidden />
          </Link>
        ))}
      </nav>
      <Suspense fallback={null}>
        <SignInSection />
      </Suspense>
    </>
  );
}
