import { Download } from "lucide-react";
import { loadCard } from "@/lib/card";
import { PageHeader } from "@/components/ui/page";
import { buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/card/print-button";

export const metadata = { title: "My member card" };

// The signed-in member's card, on white paper that stays white at night so any camera can read it.
export default async function CardPage() {
  const { org, fullName, card } = await loadCard();

  if (!card) {
    return (
      <div className="mx-auto grid max-w-md gap-5">
        <PageHeader title="My member card" />
        <p className="rounded-card bg-card p-5 text-sm shadow-card">
          Your account isn&rsquo;t linked to a member yet, so there&rsquo;s no card to show. Ask an officer to put your email on your
          name in the member list{fullName ? `, ${fullName}` : ""}.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[380px] gap-5">
      <PageHeader title="My member card" sub="Show this at the door to be scanned in." />
      <article className="scheme-light overflow-hidden rounded-hero bg-white text-neutral-900 shadow-hero print:shadow-none">
        <div className="bg-(image:--hero) px-5 py-4 text-primary-foreground">
          <p className="font-mono text-[11px] font-medium tracking-[.08em] uppercase opacity-80">Member card · {org.short_name}</p>
          <p className="font-serif text-lg leading-tight font-bold">{org.name}</p>
        </div>
        <div className="grid justify-items-center gap-1 px-5 pt-5 pb-6 text-center">
          <div role="img" aria-label="Your member QR code" className="w-[min(240px,70vw)] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: card.qr }} />
          <p className="mt-3 text-xl leading-tight font-extrabold">{card.full_name}</p>
          <p className="text-sm text-neutral-600">{card.details}</p>
          {card.position && <p className="mt-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-strong">{card.position}</p>}
          <p className="mt-2 font-mono text-sm font-semibold tracking-wide">{card.id_number}</p>
        </div>
      </article>
      <div className="flex flex-wrap justify-center gap-2 print:hidden">
        <a href="/card/image" download className={buttonVariants()}>
          <Download aria-hidden />
          Save card image
        </a>
        <PrintButton />
      </div>
      <p className="text-center text-[13px] text-muted-foreground print:hidden">
        Save the image to your phone so it opens without signal. Keep it to yourself: anyone with this code can be
        scanned in as you.
      </p>
    </div>
  );
}
