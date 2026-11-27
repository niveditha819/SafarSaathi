import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "./App";

function renderRoute(initialEntry: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter
        initialEntries={[initialEntry]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("App routes", () => {
  it("renders Dashboard hero and trip card", async () => {
    renderRoute("/");
    expect(
      await screen.findByRole("heading", { name: /Good morning, Niveditha/i }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /DBMS class/i })).toBeInTheDocument();
  });

  it("renders Compare page with all 5 modes and app pricing", async () => {
    renderRoute("/compare");
    expect(
      await screen.findByRole("heading", { name: /Compare every way to go/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Hidden: raining")).toBeInTheDocument();
    expect(screen.getByText("Walk over 15 min")).toBeInTheDocument();
    expect(await screen.findByText("Uber Go")).toBeInTheDocument();
    expect(screen.getByText("Ola Auto")).toBeInTheDocument();
    expect(screen.getByText("Rapido Bike")).toBeInTheDocument();
  });

  it("renders History page", async () => {
    renderRoute("/history");
    expect(await screen.findByRole("heading", { name: /Your trips/i })).toBeInTheDocument();
    expect(await screen.findByText(/trip\.planned/i)).toBeInTheDocument();
  });

  it("renders Settings page", async () => {
    renderRoute("/settings");
    expect(
      await screen.findByRole("heading", { name: /Commute Rules & Policy Matrix/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Budget & timing/i)).toBeInTheDocument();
  });

  it("renders Pricing page with Free, Pro (₹49), and Business plans", async () => {
    renderRoute("/pricing");
    expect(
      await screen.findByRole("heading", { name: /Plans built for daily commuters/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("₹0")).toBeInTheDocument();
    expect(screen.getByText("₹49")).toBeInTheDocument();
    expect(screen.getByText("Per employee")).toBeInTheDocument();
  });

  it("renders Live Alert & Late Flow page", async () => {
    renderRoute("/alerts");
    expect(await screen.findByRole("heading", { name: /Time to Leave Now/i })).toBeInTheDocument();
    expect(screen.getByText(/ElevenLabs Voice Dispatch/i)).toBeInTheDocument();
  });

  it("renders Calendar & Schedule page", async () => {
    renderRoute("/calendar");
    expect(
      await screen.findByRole("heading", { name: /Transit Schedule & Calendar/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Hackathon Time Machine Simulator/i)).toBeInTheDocument();
  });

  it("renders Onboarding page", async () => {
    renderRoute("/onboarding");
    expect(await screen.findByRole("heading", { name: /Meet SafarSaathi/i })).toBeInTheDocument();
  });

  it("renders NotFound page for unknown routes", async () => {
    renderRoute("/does-not-exist");
    expect(await screen.findByRole("heading", { name: /Page not found/i })).toBeInTheDocument();
  });
});
