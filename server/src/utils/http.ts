export async function fetchWithInput(
  url: string,
  timeoutMS = 5000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMS);

  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Weather service request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function ensureOkResponse(response: Response, action: string): void {
  if (response.ok) return;

  if (response.status === 429) {
    throw new Error("Rate limit exceeded. Please try again in a moment.");
  }

  if (response.status >= 500) {
    throw new Error(
      "Weather service is currently unavailable. Try again later.",
    );
  }

  throw new Error(`${action} failed (HTTP ${response.status}).`);
}
