import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "next-themes";
import { beforeEach, describe, expect, it } from "vitest";
import { ORDER, ThemeToggle } from "@/components/theme-toggle";

// Rendered with next-themes' own ThemeProvider (not this repo's wrapper) so
// the test exercises the real theme mechanism the browser will run.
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

  it("first click applies the dark class, stores theme=dark, and offers system next", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    await user.click(button);
    await waitFor(() => {
      expect(localStorage.getItem("theme")).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    await waitFor(() => {
      expect(button).toHaveAccessibleName(/^Theme: dark/);
      expect(button).toHaveAccessibleName(/Switch to system$/);
    });
  });

  it("second click stores theme=system and reports system with light next", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("dark"));
    await user.click(button);
    await waitFor(() => expect(localStorage.getItem("theme")).toBe("system"));
    await waitFor(() => {
      expect(button).toHaveAccessibleName(/^Theme: system/);
      expect(button).toHaveAccessibleName(/Switch to light$/);
    });
  });

  it("third click wraps the cycle to light and removes the dark class", async () => {
    renderToggle();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: /^Theme: system/ });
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

  it("exposes the D-16 cycle order light → dark → system", () => {
    expect(ORDER).toEqual(["light", "dark", "system"]);
  });
});
