

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      ...options,
    });
  } catch {
    throw new Error("Can't reach the server. Is it running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The server is not responding.");
  return data;
}


export function getPuzzle() {
  return request("/api/puzzle");
}


export function checkAnswer(fish, chests) {
  return request("/api/puzzle/answer", {
    method: "POST",
    body: JSON.stringify({ fish, chests }),
  });
}
