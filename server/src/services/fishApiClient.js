


const FISH_API_URL = process.env.FISH_API_URL || "http://marcconrad.com/uob/fish/api.php";
const TIMEOUT_MS = 8000; 

// Get a new puzzle
export async function fetchPuzzle() {
  // 1. Ask the API for a puzzle in JSON format
  const res = await fetch(`${FISH_API_URL}?out=json`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Fish API replied with status ${res.status}`);
  const data = await res.json(); 

  
  const fish = Number(data.fish);
  const chests = Number(data.chest ?? data.chests);
  if (typeof data.question !== "string" || !Number.isInteger(fish) || !Number.isInteger(chests)) {
    throw new Error("Unexpected reply from the Fish API");
  }


  const image = data.question.startsWith("http")
    ? await downloadAsDataUrl(data.question)
    : `data:image/png;base64,${data.question}`; // the API's base64 option sends the picture itself

  return { image, fish, chests };
}

async function downloadAsDataUrl(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Puzzle image replied with status ${res.status}`);
  const type = res.headers.get("content-type") || "image/png";
  const bytes = Buffer.from(await res.arrayBuffer());
  return `data:${type};base64,${bytes.toString("base64")}`;
}
