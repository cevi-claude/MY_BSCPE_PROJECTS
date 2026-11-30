"use client";

import { toCsv, toXlsx, type Cell } from "@/lib/export";
import { Button } from "@/components/ui/button";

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
    <div className="flex gap-1.5 print:hidden">
      <Button type="button" variant="outline" size="sm" onClick={() => download(toCsv(columns, rows), "text/csv;charset=utf-8", `${safe}.csv`)}>
        CSV
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          download(toXlsx(columns, rows, filename), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${safe}.xlsx`)
        }
      >
        Excel
      </Button>
    </div>
  );
}
