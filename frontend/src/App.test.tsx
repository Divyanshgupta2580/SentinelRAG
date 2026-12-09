import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { App } from "./App";
import { Modal, Badge } from "./components/ui";

describe("SentinelRAG Ember UI", () => {
  it("renders split-screen dark auth experience and synthetic demo quick-fill buttons", () => {
    render(<App />);
    expect(screen.getByText("SentinelRAG")).toBeInTheDocument();
    expect(screen.getByText(/Security Intelligence\. Verified Evidence\./i)).toBeInTheDocument();
    const reviewerBtn = screen.getByText("Reviewer");
    fireEvent.click(reviewerBtn);
    const emailInput = screen.getByLabelText("Email Address") as HTMLInputElement;
    expect(emailInput.value).toBe("reviewer@apexcloud.demo");
  });

  it("closes Modal on Escape key and renders semantic Badges", () => {
    const onClose = vi.fn();
    render(
      <Modal title="Test Citation" onClose={onClose} closeLabel="Close test modal">
        <Badge tone="orange">[C1]</Badge>
        <p>Evidence passage</p>
      </Modal>
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
