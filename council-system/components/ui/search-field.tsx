"use client";

import { Search } from "lucide-react";

// Pill search box with an icon; 16px text so phones don't zoom on focus.
export function SearchField({ value, onChange, placeholder, label, className = "" }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <label className={`flex h-11 items-center gap-2.5 rounded-full border border-input bg-card px-4 focus-within:ring-3 focus-within:ring-ring/50 ${className}`}>
      <Search className="size-4 flex-none text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full min-w-0 bg-transparent text-base outline-none"
      />
    </label>
  );
}
