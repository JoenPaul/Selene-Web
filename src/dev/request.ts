export async function request(path: string, body?: object) {
  const response = await fetch(
    "/api/dev/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error || "Console server unavailable. Try again.");
  return data;
}
