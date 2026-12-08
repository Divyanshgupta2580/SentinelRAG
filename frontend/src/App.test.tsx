import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { App } from "./App";

describe("SentinelRAG App", () => {
  it("renders sign-in screen and synthetic demo quick-fill buttons", () => {
    render(<App />);
    expect(screen.getByText("SentinelRAG")).toBeInTheDocument();
    expect(screen.getByText(/Security Intelligence\. Verified Evidence\./i)).toBeInTheDocument();
    const reviewerBtn = screen.getByText("Reviewer");
    fireEvent.click(reviewerBtn);
    const emailInput = screen.getByLabelText("Email Address") as HTMLInputElement;
    expect(emailInput.value).toBe("reviewer@apexcloud.demo");
  });
});
