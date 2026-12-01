
export async function getSeaConditions() {
  let res;
  try {
    res = await fetch("/api/sea", { credentials: "same-origin" });
  } catch {
    throw new Error("Can't reach the server. Is it running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Sea conditions are not available right now.");
  return data;
}
