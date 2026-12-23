import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// jsdom does not implement ResizeObserver; Radix's tooltip PopperContent
// (floating-ui) requires one when the tooltip opens on pointer movement.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver =
  globalThis.ResizeObserver ??
  (ResizeObserverStub as unknown as typeof ResizeObserver);

// jsdom does not implement window.matchMedia; next-themes reads it to resolve
// the "system" theme. The mock reports a light system preference.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});
