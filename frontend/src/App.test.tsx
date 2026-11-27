import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/App";

describe("App scaffold", () => {
  it("renders the scaffold confirmation heading", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText(/SafarSaathi — scaffold OK/i)).toBeInTheDocument();
  });
});
