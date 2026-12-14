"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useUmami } from "@/hooks/useUmami";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { track } = useUmami();

  const toggleTheme = () => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    track("theme_toggled", { to: next });
    setTheme(next);
  };

  return (
    // --- THIS IS THE FIX ---
    // Change variant="outline" to variant="ghost"
    <Button variant="ghost" size="icon" onClick={toggleTheme}>
      <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
