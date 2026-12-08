"use client";

import { useActionState } from "react";
import { scheduleReminders } from "@/app/(app)/announcements/actions";
import { countdown, DEFAULT_PLATFORMS, REMINDER_OFFSETS } from "@/lib/captions";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";
import { Input } from "@/components/ui/input";

// Pick days before the event × platforms; each pair becomes a reminder with a templated caption.
export function ScheduleForm({ announcementId, knownPlatforms }: { announcementId: string; knownPlatforms: string[] }) {
  const [state, action, pending] = useActionState(scheduleReminders, null);
  const platforms = [...new Set([...DEFAULT_PLATFORMS, ...knownPlatforms])];
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="announcement_id" value={announcementId} />
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <legend className="mb-1 text-sm font-medium">When</legend>
        {REMINDER_OFFSETS.map((n) => (
          <label key={n} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="offset" value={n} defaultChecked className="size-5" /> {countdown(n).toLowerCase()}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <legend className="mb-1 text-sm font-medium">Where</legend>
        {platforms.map((p) => (
          <label key={p} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="platform" value={p} defaultChecked={DEFAULT_PLATFORMS.includes(p)} className="size-5" /> {p}
          </label>
        ))}
        <Input name="other_platform" placeholder="Other (e.g. Instagram)" className="w-56" aria-label="Other platform" />
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Scheduling…" : "Schedule reminders"}</Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
