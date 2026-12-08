import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { discardPrivateQueries, setPrivateQueryData } from "./session-cache";

describe("session cache boundaries", () => {
  it("removes previous accounts while keeping the current account and public state", async () => {
    const client = new QueryClient();
    client.setQueryData(["private", "first", "profile"], {
      display_name: "First",
    });
    client.setQueryData(["private", "second", "profile"], {
      display_name: "Second",
    });
    client.setQueryData(["system", "readiness"], { status: "ready" });
    await discardPrivateQueries(client, "second");
    expect(
      client.getQueryData(["private", "first", "profile"]),
    ).toBeUndefined();
    expect(client.getQueryData(["private", "second", "profile"])).toEqual({
      display_name: "Second",
    });
    expect(client.getQueryData(["system", "readiness"])).toEqual({
      status: "ready",
    });
    await discardPrivateQueries(client);
    expect(
      client.getQueryData(["private", "second", "profile"]),
    ).toBeUndefined();
    client.clear();
  });
});

describe("late private results", () => {
  it("cannot write a result into another account or a public cache key", () => {
    const client = new QueryClient();
    client.setQueryData(["session"], { user: { id: "second" } });
    expect(
      setPrivateQueryData(
        client,
        "first",
        ["private", "first", "answers"],
        "private-data",
      ),
    ).toBe(false);
    expect(
      setPrivateQueryData(client, "second", ["system"], "private-data"),
    ).toBe(false);
    expect(
      setPrivateQueryData(
        client,
        "second",
        ["private", "first", "answers"],
        "private-data",
      ),
    ).toBe(false);
    expect(
      setPrivateQueryData(
        client,
        "second",
        ["private", "second", "answers"],
        "own-data",
      ),
    ).toBe(true);
    expect(
      client.getQueryData(["private", "first", "answers"]),
    ).toBeUndefined();
    expect(client.getQueryData(["private", "second", "answers"])).toBe(
      "own-data",
    );
    client.clear();
  });
});
