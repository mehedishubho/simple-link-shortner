import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "next-themes";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ORDER, ThemeToggle } from "@/components/theme-toggle";

// Vitest runs without globals, so RTL's automatic cleanup is not registered.
afterEach(cleanup);

// Rendered with next-themes' own ThemeProvider (not this repo's wrapper) so
// the test exercises the real theme mechanism the browser will run.
// D-16 cycle: light → dark → system (wrap: system → light). With the D-15
// initial state "system", the click sequence is light → dark → system → light.
function renderToggle() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ThemeToggle />
    </ThemeProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe("ThemeToggle", () => {
  it("reports the system default and light as the next target with no stored preference (D-15)", async () => {
    renderToggle();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    expect(button).toHaveAccessibleName(/Switch to light$/);
  });

  it("exposes the D-16 cycle order light → dark → system", () => {
    expect(ORDER).toEqual(["light", "dark", "system"]);
  });

  it("first click wraps to light: stores theme=light with no dark class", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("light"));
    await waitFor(() => {
      expect(button).toHaveAccessibleName(/^Theme: light/);
      expect(button).toHaveAccessibleName(/Switch to dark$/);
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });
  });

  it("second click activates dark: applies html.dark, stores theme=dark, offers system next", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("light"));
    await user.click(button);
    await waitFor(() => {
      expect(localStorage.getItem("theme")).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(button).toHaveAccessibleName(/^Theme: dark/);
      expect(button).toHaveAccessibleName(/Switch to system$/);
    });
  });

  it("full cycle wraps back to light and removes the dark class", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    // system → light → dark → system → light (the D-16 wrap at the cycle's end)
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("light"));
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("dark"));
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("system"));
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("light"));
    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(button).toHaveAccessibleName(/^Theme: light/);
      expect(button).toHaveAccessibleName(/Switch to dark$/);
    });
  });
});
