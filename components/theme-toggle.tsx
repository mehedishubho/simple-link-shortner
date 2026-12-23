"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const ORDER = ["light", "dark", "system"] as const;

type ThemeToggleProps = {
  /**
   * Wrap in a local TooltipProvider (the default) so the toggle is testable
   * standalone. Pass false when the app shell already supplies one.
   */
  provider?: boolean;
};

// Hydration-safe mounted check: the server (and the hydration render) report
// false so the placeholder markup matches SSR exactly; React flips to the
// client snapshot (true) right after hydration. Equivalent to the classic
// useEffect(() => setMounted(true)) pattern without the cascading render.
const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeToggle({ provider = true }: ThemeToggleProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const { theme, setTheme } = useTheme();

  if (!mounted) {
    // Keep markup identical to the server render so hydration never mismatches.
    return <Button variant="ghost" size="icon" aria-hidden />;
  }

  const next = ORDER[(ORDER.indexOf(theme as (typeof ORDER)[number]) + 1) % ORDER.length];

  const toggle = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Theme: ${theme}. Switch to ${next}`}
          onClick={() => setTheme(next)}
        >
          {theme === "system" ? <Monitor /> : theme === "dark" ? <Moon /> : <Sun />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{`Switch to ${next}`}</TooltipContent>
    </Tooltip>
  );

  if (!provider) {
    return toggle;
  }

  return <TooltipProvider>{toggle}</TooltipProvider>;
}
