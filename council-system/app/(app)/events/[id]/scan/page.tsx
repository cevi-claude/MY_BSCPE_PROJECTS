import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { LinkButton, PageHeader } from "@/components/ui/page";
import { DoorScanner } from "@/components/events/door-scanner";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Scan cards" };

export default async function ScanPage({ params }: PageProps<"/events/[id]/scan">) {
  await requireRole("admin", "officer");
  const { id } = await params;
  const supabase = await createClient();
  const { data: event } = await supabase.from("events").select("id, name, date, require_time_out, locked").eq("id", id).maybeSingle();
  if (!event) notFound();

  return (
    <div className="mx-auto grid max-w-md gap-5">
      <PageHeader
        eyebrow={<span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-brand-strong uppercase">{formatDate(event.date)}</span>}
        title="Scan cards"
        sub={event.name}
        actions={<LinkButton href={`/events/${event.id}`} icon={ArrowLeft}>Back to event</LinkButton>}
      />
      {event.locked ? (
        <p className="rounded-[20px] bg-owed-soft px-[18px] py-4 text-sm font-semibold text-owed">
          Fines were generated for this event, so attendance is locked. Undo the fines on the event page to scan again.
        </p>
      ) : (
        <DoorScanner eventId={event.id} requireTimeOut={event.require_time_out} />
      )}
    </div>
  );
}
