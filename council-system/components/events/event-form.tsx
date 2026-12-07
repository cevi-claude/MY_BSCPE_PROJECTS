"use client";

import { useActionState } from "react";
import { saveEvent } from "@/app/(app)/events/actions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type EventFields = {
  id: string;
  name: string;
  date: string;
  venue: string | null;
  description: string | null;
  officer_fine: number;
  member_fine: number;
  require_time_out: boolean;
  half_fine_no_time_out: boolean;
  late_after: string | null;
  late_fine: number;
};

// Create (no event; defaults from org settings) or edit.
export function EventForm({ event, defaults }: { event?: EventFields; defaults: { officer_fine: number; member_fine: number; date: string } }) {
  const [state, action, pending] = useActionState(saveEvent, null);
  const v = event ?? { ...defaults, name: "", venue: "", description: "", require_time_out: false, half_fine_no_time_out: false, late_after: null, late_fine: 0 };

  return (
    <form action={action} className="grid gap-3">
      {event && <input type="hidden" name="id" value={event.id} />}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="name">Event name</Label>
          <Input id="name" name="name" defaultValue={v.name} placeholder="General Assembly" required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="date">Date</Label>
          <Input id="date" name="date" type="date" defaultValue={v.date} required />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="venue">Venue</Label>
        <Input id="venue" name="venue" defaultValue={v.venue ?? ""} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" defaultValue={v.description ?? ""} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="officer_fine">Officer fine if absent (₱)</Label>
          <Input id="officer_fine" name="officer_fine" type="number" min="0" step="0.01" defaultValue={Number(v.officer_fine).toFixed(2)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="member_fine">Member fine if absent (₱)</Label>
          <Input id="member_fine" name="member_fine" type="number" min="0" step="0.01" defaultValue={Number(v.member_fine).toFixed(2)} required />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="late_after">Late after (optional)</Label>
          <Input id="late_after" name="late_after" type="time" defaultValue={v.late_after?.slice(0, 5) ?? ""} />
          <p className="text-xs text-muted-foreground">Scanned Time Ins after this are marked late.</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="late_fine">Late fine (₱)</Label>
          <Input id="late_fine" name="late_fine" type="number" min="0" step="0.01" defaultValue={Number(v.late_fine).toFixed(2)} />
          <p className="text-xs text-muted-foreground">Added to anything else they owe for this event. 0 = no fine.</p>
        </div>
      </div>
      <fieldset className="grid gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="require_time_out" defaultChecked={v.require_time_out} className="size-4" />
          Time Out required
        </label>
        <label className="flex items-center gap-2 pl-6">
          <input type="checkbox" name="half_fine_no_time_out" defaultChecked={v.half_fine_no_time_out} className="size-4" />
          Half fine if Time Out is missing (otherwise it counts as absent)
        </label>
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : event ? "Save" : "Create event"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
