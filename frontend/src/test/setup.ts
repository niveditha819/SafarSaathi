import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { handlers, resetMswState } from "./mswHandlers";

configure({ asyncUtilTimeout: 5000 });

export const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetMswState();
});
afterAll(() => server.close());

if (typeof window !== "undefined") {
  Object.defineProperty(window, "speechSynthesis", {
    writable: true,
    value: {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: vi.fn(() => []),
    },
  });

  if (typeof window.SpeechSynthesisUtterance === "undefined") {
    class MockUtterance {
      text: string;
      lang = "en-IN";
      rate = 1;
      voice: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  }
}
