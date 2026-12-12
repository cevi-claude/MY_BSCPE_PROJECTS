"use client";

import { Moon, Sun } from "lucide-react";

// Night mode follows the device until someone flips it here; the choice is kept per browser.
// The icons swap with CSS (dark:), so the server render never disagrees with the page.
export function NightToggle({ className = "", label = false }: { className?: string; label?: boolean }) {
  const flip = () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  };
  return (
    <button type="button" onClick={flip} className={className} aria-label={label ? undefined : "Switch between light and night mode"} title="Light / Night">
      <Moon className="size-[18px] dark:hidden" aria-hidden />
      <Sun className="hidden size-[18px] dark:block" aria-hidden />
      {label && (
        <>
          <span className="dark:hidden">Night mode</span>
          <span className="hidden dark:inline">Light mode</span>
        </>
      )}
    </button>
  );
}
