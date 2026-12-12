"use client";

import { useActionState, useState } from "react";
import { saveAnnouncement } from "@/app/(app)/announcements/actions";
import { fbCaption, gcCaption, type CaptionEvent } from "@/lib/captions";
import { formatDate } from "@/lib/format";
import { todayManila } from "@/lib/form";
import { useLeaveWarning } from "@/components/ui/use-leave-warning";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/dashboard/parts";
import { CopyButton } from "@/components/ui/copy-button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export type AnnouncementFields = { id: string; title: string; body: string; event_id: string | null; status: string };
type EventOption = CaptionEvent & { id: string };

// Create or edit. With an existing announcement it also shows live FB / GC captions to copy.
export function AnnouncementForm({
  announcement,
  events,
  orgShort,
}: {
  announcement?: AnnouncementFields;
  events: EventOption[];
  orgShort: string;
}) {
  const [state, action, pending] = useActionState(saveAnnouncement, null);
  const [title, setTitle] = useState(announcement?.title ?? "");
  const [body, setBody] = useState(announcement?.body ?? "");
  const [eventId, setEventId] = useState(announcement?.event_id ?? "");
  const [status, setStatus] = useState(announcement?.status ?? "draft");
  const label = status === "draft" ? "Save draft" : announcement?.status === "published" ? "Save" : "Publish";
  const event = events.find((e) => e.id === eventId) ?? null;
  const dirty = announcement
    ? title !== announcement.title || body !== announcement.body || eventId !== (announcement.event_id ?? "") || status !== announcement.status
    : !!(title.trim() || body.trim());
  useLeaveWarning(dirty, "This announcement has unsaved changes. Leave without saving?");
  // Upcoming events first (soonest on top), past ones after.
  const today = todayManila();
  const upcoming = events.filter((e) => e.date >= today).sort((x, y) => x.date.localeCompare(y.date));
  const past = events.filter((e) => e.date < today);
  const option = (e: EventOption) => <option key={e.id} value={e.id}>{e.name} · {formatDate(e.date)}</option>;
  const captions = [
    ["Facebook Page", fbCaption({ title, body, orgShort, event })],
    ["Group chat", gcCaption({ title, body, orgShort, event })],
  ] as const;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form action={action} className="grid content-start gap-3">
        {announcement && <input type="hidden" name="id" value={announcement.id} />}
        <div className="grid gap-1.5">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="body">Message</Label>
          <textarea
            id="body"
            name="body"
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="rounded-xl border border-input bg-transparent px-3 py-2 text-base outline-none md:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="event_id">Related event</Label>
            <NativeSelect id="event_id" name="event_id" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">None</option>
              {upcoming.length > 0 && <optgroup label="Coming up">{upcoming.map(option)}</optgroup>}
              {past.length > 0 && <optgroup label="Past">{past.map(option)}</optgroup>}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Draft (officers only)</option>
              <option value="published">Published (members see it)</option>
            </NativeSelect>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button>
          <FormStatus state={state} />
        </div>
      </form>

      {announcement && (
        <div className="grid content-start gap-3">
          {captions.map(([label, caption]) => (
            <div key={label} className="grid gap-2 rounded-tile bg-muted p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Chip tone="brand">{label} caption</Chip>
                <CopyButton text={caption} />
              </div>
              <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink-2">{caption}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
