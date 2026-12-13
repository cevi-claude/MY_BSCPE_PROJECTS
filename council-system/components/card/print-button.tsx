"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <div className="flex justify-center print:hidden">
      <Button type="button" variant="outline" onClick={() => print()}><Printer aria-hidden />Print card</Button>
    </div>
  );
}
