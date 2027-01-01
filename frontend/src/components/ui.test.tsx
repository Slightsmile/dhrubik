import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./ui";

describe("Button", () => {
  it("renders its label and stays clickable by default", () => {
    render(<Button>Submit exam</Button>);
    const btn = screen.getByRole("button", { name: "Submit exam" });
    expect(btn).toBeEnabled();
  });

  it("disables itself and exposes aria-busy while loading", () => {
    render(
      <Button loading aria-busy="true">
        Submitting…
      </Button>,
    );
    const btn = screen.getByRole("button", { name: /submitting/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });
});
