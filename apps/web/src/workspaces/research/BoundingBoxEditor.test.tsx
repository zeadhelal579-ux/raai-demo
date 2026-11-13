import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { BoundingBoxEditor, type Box } from "@raai/ui/annotation";

const labels = {
  group: "Bounding box editor",
  instructions: "Drag to move.",
  coordinates: (b: Box) => `x ${b.x} · y ${b.y} · w ${b.width} · h ${b.height}`,
  noBox: "No box yet.",
  reset: "Reset to suggestion",
};

const suggestion: Box = { x: 100, y: 80, width: 300, height: 200 };

function Harness({ initial }: { initial: Box | null }) {
  const [box, setBox] = useState<Box | null>(initial);
  return (
    <BoundingBoxEditor
      imageUrl="/frame.jpg"
      alt="A frame"
      value={box}
      onChange={setBox}
      suggestion={suggestion}
      labels={labels}
    />
  );
}

/** jsdom never loads images, so tell the editor how big this one is. */
function loadImage(width = 1000, height = 500) {
  const img = screen.getByAltText("A frame") as HTMLImageElement;
  Object.defineProperty(img, "naturalWidth", { value: width, configurable: true });
  Object.defineProperty(img, "naturalHeight", { value: height, configurable: true });
  fireEvent.load(img);
}

describe("BoundingBoxEditor", () => {
  it("names the editor and shows the box coordinates in the caption", () => {
    render(<Harness initial={suggestion} />);
    loadImage();
    expect(screen.getByRole("group", { name: "Bounding box editor" })).toBeInTheDocument();
    expect(screen.getByText("x 100 · y 80 · w 300 · h 200")).toBeInTheDocument();
  });

  it("says so, and offers no box to move, when none is drawn yet", () => {
    const { container } = render(<Harness initial={null} />);
    loadImage();
    expect(screen.getByText("No box yet.")).toBeInTheDocument();
    expect(container.querySelector("[data-bounding-box]")).toBeNull();
  });

  it("renders all eight resize handles", () => {
    const { container } = render(<Harness initial={suggestion} />);
    loadImage();
    const handles = [...container.querySelectorAll("[data-handle]")].map((h) =>
      h.getAttribute("data-handle"),
    );
    expect(handles.sort()).toEqual(["e", "n", "ne", "nw", "s", "se", "sw", "w"]);
  });

  it("nudges by 1 px with an arrow key and by 10 px with Shift", async () => {
    const user = userEvent.setup();
    render(<Harness initial={suggestion} />);
    loadImage();
    screen.getByRole("group", { name: "Bounding box editor" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("x 101 · y 80 · w 300 · h 200")).toBeInTheDocument();
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(screen.getByText("x 101 · y 90 · w 300 · h 200")).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowUp}");
    expect(screen.getByText("x 99 · y 89 · w 300 · h 200")).toBeInTheDocument();
  });

  it("will not nudge the box out of the picture", async () => {
    const user = userEvent.setup();
    render(<Harness initial={{ x: 0, y: 0, width: 300, height: 200 }} />);
    loadImage();
    screen.getByRole("group", { name: "Bounding box editor" }).focus();
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(screen.getByText("x 0 · y 0 · w 300 · h 200")).toBeInTheDocument();
  });

  it("puts the model's box back with the reset button, which is off while they match", async () => {
    const user = userEvent.setup();
    render(<Harness initial={suggestion} />);
    loadImage();
    const reset = screen.getByRole("button", { name: "Reset to suggestion" });
    expect(reset).toBeDisabled();
    screen.getByRole("group", { name: "Bounding box editor" }).focus();
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(reset).toBeEnabled();
    await user.click(reset);
    expect(screen.getByText("x 100 · y 80 · w 300 · h 200")).toBeInTheDocument();
    expect(reset).toBeDisabled();
  });

  it("keeps the surface left-to-right, because geometry does not mirror in Arabic", () => {
    render(<Harness initial={suggestion} />);
    expect(screen.getByRole("group", { name: "Bounding box editor" })).toHaveAttribute("dir", "ltr");
  });
});
