"use client";

import { Button } from "@/components/ui/button";

// The browser's print dialog also does "Save as PDF".
export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()} className="print:hidden">
      Print / Save as PDF
    </Button>
  );
}
