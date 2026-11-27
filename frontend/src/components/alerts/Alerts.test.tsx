import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_LATE_MESSAGE, MOCK_TRIP } from "@/mocks/trip";
import { LateMessageSheet } from "./LateMessageSheet";
import { LeaveNowModal } from "./LeaveNowModal";

describe("Alert overlays", () => {
  it("LeaveNowModal renders and closes on Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <LeaveNowModal
        open
        onClose={onClose}
        trip={MOCK_TRIP}
        onLeaving={vi.fn()}
        onSnooze={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: /Time to leave/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("LateMessageSheet shows draft and closes on Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <LateMessageSheet
        open
        onClose={onClose}
        message={MOCK_LATE_MESSAGE}
        onApprove={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: /Running late message/i })).toBeInTheDocument();
    expect(screen.getByText(/Nothing is sent until you approve/i)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
