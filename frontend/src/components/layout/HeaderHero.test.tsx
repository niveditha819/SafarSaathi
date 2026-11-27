import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeaderHero } from "./HeaderHero";

describe("HeaderHero", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders title, eyebrow, and subtitle", () => {
    render(
      <HeaderHero
        eyebrow="THURSDAY, 27 NOV · BENGALURU"
        title="Good morning, Niveditha"
        subtitle="Your next plan: DBMS class at 10:00 AM."
      />,
    );
    expect(screen.getByRole("heading", { name: /Good morning, Niveditha/i })).toBeInTheDocument();
    expect(screen.getByText(/THURSDAY, 27 NOV/i)).toBeInTheDocument();
    expect(screen.getByText(/DBMS class/i)).toBeInTheDocument();
  });

  it("never renders broken img when header photo fails to load", async () => {
    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => {
          this.onerror?.();
        });
      }
    }
    vi.stubGlobal("Image", FailingImage);

    render(<HeaderHero title="Compare every way to go" />);
    await waitFor(() => {
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: /Compare every way to go/i })).toBeInTheDocument();
  });

  it("renders the header img when image loads successfully", async () => {
    class LoadedImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }
    vi.stubGlobal("Image", LoadedImage);

    render(<HeaderHero title="Your trips" />);
    await waitFor(() => {
      expect(screen.getByRole("img")).toBeInTheDocument();
    });
  });
});
