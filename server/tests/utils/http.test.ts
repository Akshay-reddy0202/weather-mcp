import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchWithInput, ensureOkResponse } from "../../src/utils/http.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ensureOkResponse", () => {
  it("does nothing when response.ok is true", () => {
    const res = new Response("ok", { status: 200 });
    expect(() => ensureOkResponse(res, "Weather lookup")).not.toThrow();
  });

  it("throws a rate-limit message on HTTP 429", () => {
    const res = new Response("too many", { status: 429 });
    expect(() => ensureOkResponse(res, "Weather lookup")).toThrow(
      "Rate limit exceeded. Please try again in a moment.",
    );
  });

  it("throws an unavailable message on 5xx responses", () => {
    const res = new Response("error", { status: 503 });
    expect(() => ensureOkResponse(res, "Weather lookup")).toThrow(
      "Weather service is currently unavailable. Try again later.",
    );
  });

  it("throws an action-specific message on other non-ok statuses", () => {
    const res = new Response("not found", { status: 404 });
    expect(() => ensureOkResponse(res, "Location lookup")).toThrow(
      "Location lookup failed (HTTP 404).",
    );
  });
});

describe("fetchWithInput", () => {
  it("calls fetch with an AbortSignal and returns the response", async () => {
    const mockResponse = new Response(JSON.stringify({ ok: true }), {
      status: 200,
    });
    const fetchMock = vi.fn().mockResolvedValue(mockResponse);
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchWithInput("https://example.com/weather");

    expect(res).toBe(mockResponse);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/weather",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("throws a timeout error when fetch aborts with AbortError", async () => {
    const abortError = new Error("The operation was aborted");
    abortError.name = "AbortError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortError));

    await expect(
      fetchWithInput("https://example.com/weather", 10),
    ).rejects.toThrow("Weather service request timed out");
  });

  it("rethrows non-abort errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));

    await expect(fetchWithInput("https://example.com/weather")).rejects.toThrow(
      "Network down",
    );
  });
});
