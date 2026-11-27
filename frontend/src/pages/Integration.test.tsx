import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { LeaveNowModal } from "@/components/alerts/LeaveNowModal";
import { MOCK_LATE_MESSAGE, MOCK_TRIP } from "@/mocks/trip";
import { setMswAlert, setMswPending } from "@/test/mswHandlers";
import { server } from "@/test/setup";

function renderApp(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter
        initialEntries={[route]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Frontend integration flows (MSW)", () => {
  it("shows ErrorState when /api/trips/next returns 500", async () => {
    server.use(
      http.get("/api/trips/next", () =>
        HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "Backend down" } },
          { status: 500 },
        ),
      ),
    );
    renderApp("/");
    expect(await screen.findByText(/Backend down/i, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try again/i })).toBeInTheDocument();
  });

  it("saves updated rules on Settings page", async () => {
    const user = userEvent.setup();
    renderApp("/settings");
    const homeInput = await screen.findByLabelText(/Home location label/i);
    await user.clear(homeInput);
    await user.type(homeInput, "Koramangala 4th Block");

    const saveBtn = await screen.findByRole("button", { name: /Save changes/i });
    await user.click(saveBtn);
    expect(await screen.findByText("Rules saved")).toBeInTheDocument();
    expect(screen.getByText(/₹49 \/ month/i)).toBeInTheDocument();
    expect(screen.getByText(/Business \(Companies\)/i)).toBeInTheDocument();
  });

  it("opens LateMessageSheet on LATE alert and approves message once", async () => {
    const user = userEvent.setup();
    setMswPending({ ...MOCK_LATE_MESSAGE });
    setMswAlert({ type: "LATE", tripId: MOCK_TRIP.tripId, firedAt: MOCK_TRIP.updatedAt });
    renderApp("/");

    const approveBtn = await screen.findByRole("button", { name: /Approve & send/i });
    await user.click(approveBtn);
    expect(await screen.findByText("Message sent")).toBeInTheDocument();
  });

  it("shows Play alert fallback button when audio autoplay rejects", async () => {
    const playReject = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    vi.stubGlobal(
      "Audio",
      class {
        play = playReject;
      },
    );
    render(
      <LeaveNowModal
        open
        onClose={vi.fn()}
        trip={MOCK_TRIP}
        audioUrl="/api/voice/audio/abc.mp3"
        onLeaving={vi.fn()}
        onSnooze={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Play alert/i })).toBeInTheDocument();
    });
    vi.unstubAllGlobals();
  });
});
