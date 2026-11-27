import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { MOCK_TRIP } from "@/mocks/trip";
import { TripCard } from "./TripCard";

describe("TripCard", () => {
  it("shows leave time, mode, ETA, cost, rain and explanation", () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <TripCard trip={MOCK_TRIP} />
      </MemoryRouter>,
    );
    expect(screen.getAllByText(/9:05/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Take the/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Metro/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("38 min")).toBeInTheDocument();
    expect(screen.getByText("₹45")).toBeInTheDocument();
    expect(screen.getByText("70% rain")).toBeInTheDocument();
    expect(screen.getByText(MOCK_TRIP.explanation)).toBeInTheDocument();
  });
});
