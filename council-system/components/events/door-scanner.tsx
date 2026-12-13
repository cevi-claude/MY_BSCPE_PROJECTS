"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { scanCard, type ScanResult } from "@/app/(app)/events/actions";

const clock = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" });
const at = (t?: string | null) => (t ? clock.format(new Date(t)) : "");

const GOOD = "bg-paid-soft text-paid";
const WARN = "bg-warn-soft text-warn";
const BAD = "bg-owed-soft text-owed";

function describe(r: ScanResult): [string, string] {
  switch (r.status) {
    case "in": return [GOOD, `Time In · ${at(r.time_in)}`];
    case "out": return [GOOD, `Time Out · ${at(r.time_out)}`];
    case "already_in": return [WARN, `Already in since ${at(r.time_in)}`];
    case "already_out": return [WARN, `Already out at ${at(r.time_out)}`];
    case "no_time_in": return [WARN, "No Time In yet. Switch to Time In to scan them in first."];
    case "unknown": return [BAD, "Not a member card for this council."];
    case "locked": return [BAD, "Fines were generated, so attendance is locked."];
    default: return [BAD, r.message ?? "Couldn't save that scan. Try again."];
  }
}

// Camera at the door: reads member card QRs (jsQR, so it works on iPhone too) and records Time In or Time Out.
export function DoorScanner({ eventId, requireTimeOut }: { eventId: string; requireTimeOut: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | "blocked">("starting");
  const [out, setOut] = useState(false);
  const [last, setLast] = useState<ScanResult | null>(null);
  const [log, setLog] = useState<ScanResult[]>([]);
  const outRef = useRef(out);
  useEffect(() => { outRef.current = out; }, [out]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let raf = 0;
    let busy = false;
    let lastCode = "";
    let lastAt = 0;
    let lastFrame = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    const tick = async (now: number) => {
      raf = requestAnimationFrame(tick);
      const v = video.current;
      if (busy || !v || v.readyState < 2 || now - lastFrame < 150) return;
      lastFrame = now;
      const scale = Math.min(1, 640 / v.videoWidth);
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const hit = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
      // The same card held up for a few seconds counts once.
      if (!hit || (hit.data === lastCode && now - lastAt < 4000)) return;
      lastCode = hit.data;
      lastAt = now;
      busy = true;
      let r: ScanResult;
      try {
        r = await scanCard(eventId, hit.data, outRef.current);
      } catch {
        r = { status: "error", message: "No connection. Try that card again." };
        lastCode = "";
      }
      busy = false;
      lastAt = performance.now();
      navigator.vibrate?.(r.status === "in" || r.status === "out" ? 80 : [60, 60, 60]);
      setLast(r);
      if (r.name) setLog((l) => [r, ...l].slice(0, 30));
    };

    // No mediaDevices (old browser, or not https) throws inside the chain and lands in catch.
    Promise.resolve()
      .then(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }))
      .then((s) => {
        stream = s;
        if (stopped || !video.current) return s.getTracks().forEach((t) => t.stop());
        video.current.srcObject = s;
        void video.current.play();
        setCamera("on");
        raf = requestAnimationFrame(tick);
      })
      .catch(() => setCamera("blocked"));

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [eventId]);

  const [tone, text] = last ? describe(last) : ["bg-card shadow-card", "Hold a member card up to the camera."];
  const counted = log.filter((r) => r.status === "in" || r.status === "out").length;

  return (
    <div className="grid gap-4">
      {requireTimeOut && (
        <div role="radiogroup" aria-label="Scan mode" className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
          {([false, true] as const).map((o) => (
            <button
              key={String(o)}
              type="button"
              role="radio"
              aria-checked={out === o}
              onClick={() => { setOut(o); setLast(null); }}
              className={`min-h-11 rounded-full text-sm font-bold ${out === o ? "bg-primary text-primary-foreground shadow-card" : "text-muted-foreground"}`}
            >
              {o ? "Time Out" : "Time In"}
            </button>
          ))}
        </div>
      )}

      <div className="relative aspect-square overflow-hidden rounded-hero bg-neutral-900">
        <video ref={video} muted playsInline className="size-full object-cover" />
        {camera === "on" && <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-white/80" />}
        {camera !== "on" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white">
            {camera === "starting"
              ? "Starting the camera…"
              : "The camera is blocked. Allow camera access for this site in your browser settings, then reload."}
          </p>
        )}
      </div>

      <div aria-live="polite" className={`grid gap-0.5 rounded-[20px] px-[18px] py-4 ${tone}`}>
        {last?.name && (
          <p className="text-lg leading-tight font-extrabold">
            {last.name}
            {last.late && last.status === "in" && <span className="ml-2 rounded-full bg-warn-soft px-2.5 py-[3px] align-middle text-xs font-bold text-warn">Late</span>}
          </p>
        )}
        <p className={last?.name ? "text-sm font-semibold" : "text-[15px] font-bold"}>{text}</p>
        {last?.name && (
          <p className="text-[13px] opacity-80">{[last.id_number, last.section, last.active === false && "inactive"].filter(Boolean).join(" · ")}</p>
        )}
      </div>

      {log.length > 0 && (
        <section className="grid gap-2">
          <h2 className="text-sm font-bold">
            This session <span className="font-normal text-muted-foreground">· {counted} recorded</span>
          </h2>
          <ul className="divide-y overflow-hidden rounded-card bg-card shadow-card">
            {log.map((r, i) => {
              const [t, label] = describe(r);
              return (
                <li key={i} className="flex items-center gap-3 px-[18px] py-2.5">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{r.name}</span>
                  <span className={`rounded-full px-2.5 py-[3px] text-xs font-bold whitespace-nowrap ${t}`}>{label.split(".")[0]}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
