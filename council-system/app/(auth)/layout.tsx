import { Landmark } from "lucide-react";

// Shared frame for sign in, sign up and password pages. No council is known yet, so no org branding.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-10">
      <header className="grid justify-items-center gap-2 text-center">
        <span className="grid size-[52px] place-items-center rounded-full bg-primary text-primary-foreground">
          <Landmark className="size-6" aria-hidden />
        </span>
        <p className="font-serif text-[11px] tracking-[0.14em] text-muted-foreground uppercase">Student council</p>
        <p className="font-serif text-[26px] leading-tight font-bold text-brand-strong">Council System</p>
      </header>
      {children}
    </main>
  );
}
