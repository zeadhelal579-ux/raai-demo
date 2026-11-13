import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type { UseQueryResult } from "@tanstack/react-query";
import { QueryState } from "./QueryState";

function makeQuery(
  overrides: Partial<UseQueryResult<string[], unknown>>,
): QueryStateTestQuery {
  return {
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  };
}

type QueryStateTestQuery = Pick<
  UseQueryResult<string[], unknown>,
  "data" | "isPending" | "isError" | "error" | "refetch"
>;

// QueryState reads its default copy from the shared translations, like the real app does.
beforeAll(() => {
  initI18n("en");
});

describe("QueryState", () => {
  it("shows the skeleton on first load, before any data exists", () => {
    render(
      <QueryState
        query={makeQuery({ isPending: true })}
        skeleton={<p>loading-skeleton</p>}
      >
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    expect(screen.getByText("loading-skeleton")).toBeInTheDocument();
  });

  it("shows the error state, never the empty state, when it fails with no data at all", () => {
    render(
      <QueryState
        query={makeQuery({
          isError: true,
          data: undefined,
          error: new Error("network down"),
        })}
        skeleton={<p>loading-skeleton</p>}
        empty={<p>empty-state</p>}
      >
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("empty-state")).not.toBeInTheDocument();
  });

  it("calls refetch when the error state's retry button is pressed", async () => {
    const refetch = vi.fn();
    render(
      <QueryState query={makeQuery({ isError: true, refetch })} skeleton={null}>
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    screen.getByRole("button", { name: "Try again" }).click();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows the empty state when data has loaded but isEmpty(data) is true", () => {
    render(
      <QueryState
        query={makeQuery({ data: [] })}
        skeleton={<p>loading-skeleton</p>}
        isEmpty={(d) => d.length === 0}
        empty={<p>empty-state</p>}
      >
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    expect(screen.getByText("empty-state")).toBeInTheDocument();
  });

  it("renders the data on a healthy success", () => {
    render(
      <QueryState
        query={makeQuery({ data: ["a", "b"] })}
        skeleton={<p>loading-skeleton</p>}
        isEmpty={(d) => d.length === 0}
      >
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    expect(screen.getByText("a,b")).toBeInTheDocument();
  });

  it("keeps showing existing data with a stale-data warning, never blanking it, when a background refetch fails", () => {
    render(
      <QueryState
        query={makeQuery({ data: ["a", "b"], isError: true })}
        skeleton={<p>loading-skeleton</p>}
        isEmpty={(d) => d.length === 0}
      >
        {(data) => <p>{data.join(",")}</p>}
      </QueryState>,
    );
    expect(screen.getByText("a,b")).toBeInTheDocument();
    expect(
      screen.getByText("Showing saved data. Couldn't refresh."),
    ).toBeInTheDocument();
  });
});
