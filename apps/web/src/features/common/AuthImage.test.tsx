import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../app/data/apiClient";
import { AuthImage } from "./AuthImage";

describe("AuthImage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("passes public mock asset URLs directly without an API request", () => {
    const getSpy = vi.spyOn(apiClient, "get");
    const { container } = render(
      <AuthImage src="/mock-media/cattle/holstein.jpg" alt="Cow" />,
    );
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "/mock-media/cattle/holstein.jpg");
    expect(getSpy).not.toHaveBeenCalled();
  });

  it("fetches /api/v1/ images via authenticated apiClient as a blob and revokes on unmount", async () => {
    const blob = new Blob(["fake-png"], { type: "image/png" });
    const getSpy = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: blob } as never);
    const createSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-image");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const { container, unmount } = render(
      <AuthImage
        src="/api/v1/predictions/obs-1/image"
        alt="Cow snapshot"
        fallback={<span>loading</span>}
      />,
    );

    await waitFor(() => {
      expect(container.querySelector("img")).toHaveAttribute(
        "src",
        "blob:mock-image",
      );
    });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/predictions/obs-1/image", {
      responseType: "blob",
    });
    expect(createSpy).toHaveBeenCalledWith(blob);
    unmount();
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-image");
  });

  it("renders fallback cleanly when protected image fetch fails", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(new Error("404"));
    render(
      <AuthImage
        src="/api/v1/predictions/missing/image"
        fallback={<span>no image</span>}
      />,
    );
    expect(await screen.findByText("no image")).toBeInTheDocument();
  });
});
