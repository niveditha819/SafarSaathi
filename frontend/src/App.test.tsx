import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "./App";

function renderRoute(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <App />
    </MemoryRouter>,
  );
}

describe("App routes", () => {
  it("renders Dashboard hero and trip card", async () => {
    renderRoute("/");
    expect(await screen.findByRole("heading", { name: /Good morning, Niveditha/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /DBMS class/i })).toBeInTheDocument();
  });

  it("renders Compare page with all 5 modes", async () => {
    renderRoute("/compare");
    expect(
      await screen.findByRole("heading", { name: /Compare every way to go/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hidden: raining")).toBeInTheDocument();
    expect(screen.getByText("Walk over 15 min")).toBeInTheDocument();
  });

  it("renders History page", async () => {
    renderRoute("/history");
    expect(await screen.findByRole("heading", { name: /Your trips/i })).toBeInTheDocument();
  });

  it("renders Settings page", async () => {
    renderRoute("/settings");
    expect(await screen.findByRole("heading", { name: /Your travel rules/i })).toBeInTheDocument();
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
