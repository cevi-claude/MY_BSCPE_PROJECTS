"use client";

import { useState } from "react";
import { Printer, ReceiptText, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Share the receipt link (phone share sheet, or copy where there is none) and print / save as PDF.
export function ReceiptActions({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = location.href;
    if (navigator.share) return navigator.share({ title, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <div className="flex flex-wrap justify-center gap-2 print:hidden">
      <Button type="button" onClick={share}><Share2 aria-hidden />{copied ? "Link copied" : "Share"}</Button>
      <Button type="button" variant="outline" onClick={() => print()}><Printer aria-hidden />Print or save PDF</Button>
    </div>
  );
}

// Small round link to a payment's public receipt, for payment rows.
export function ReceiptLink({ code }: { code: string }) {
  return (
    <a href={`/r/${code}`} target="_blank" aria-label="Open receipt" title="Open receipt" className="grid size-10 flex-none place-items-center rounded-full text-muted-foreground hover:bg-brand-soft hover:text-brand-strong">
      <ReceiptText aria-hidden className="size-[18px]" />
    </a>
  );
}
