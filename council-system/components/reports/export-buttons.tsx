"use client";

import { toCsv, toXlsx, type Cell } from "@/lib/export";
import { Download } from "lucide-react";
import { buttonStyles } from "@/components/ui/page";

function download(data: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

// filename without extension. Money columns should be numbers (pesos), not formatted strings.
export function ExportButtons({ filename, columns, rows }: { filename: string; columns: string[]; rows: Cell[][] }) {
  const safe = filename.replace(/[^\w.-]+/g, "_");
  return (
    <div className="flex gap-2 print:hidden">
      <button type="button" className={buttonStyles.outline} onClick={() => download(toCsv(columns, rows), "text/csv;charset=utf-8", `${safe}.csv`)}>
        <Download className="size-4" aria-hidden /> CSV
      </button>
      <button
        type="button"
        className={buttonStyles.outline}
        onClick={() =>
          download(toXlsx(columns, rows, filename), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${safe}.xlsx`)
        }
      >
        <Download className="size-4" aria-hidden /> Excel
      </button>
    </div>
  );
}
