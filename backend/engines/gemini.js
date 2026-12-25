/**
 * Gemini engine: Google's multimodal LLM (online, needs an API key).
 *
 * The model is given our own class list, so its answers use the same label
 * format as the local model (e.g. "Tomato___Late_blight").
 *
 * .env:
 *   GEMINI_API_KEY=...        (the name api_key_gemini is also accepted)
 *   GEMINI_MODEL=gemini-3.1-flash-lite   (optional; lite models answer in ~1-3 s,
 *                                         the full flash models took ~30 s in tests)
 */
const fs = require("fs");
const path = require("path");
const { EngineError } = require("./errors");

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const CLASSES_FILE = path.join(__dirname, "..", "..", "model", "disease", "weights", "classes.json");

const apiKey = () => process.env.GEMINI_API_KEY || process.env.api_key_gemini;
const modelName = () => process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

function loadClasses() {
  try {
    return JSON.parse(fs.readFileSync(CLASSES_FILE, "utf8"));
  } catch {
    return [];
  }
}

function buildPrompt(classes) {
  const known = classes.length
    ? `Choose labels from this list when one fits, copying the spelling exactly:\n${classes.join("\n")}\n` +
      `If none fits, use a short English label starting with "Other: ".\n`
    : "";
  return (
    `You are a plant pathologist. Look at the leaf photo and identify the crop and its disease (or healthy).\n` +
    known +
    `Return JSON only: {"predictions":[{"label":string,"confidence":number}]} ` +
    `with at most 3 items sorted by confidence, confidence between 0 and 1. ` +
    `If the image is not a plant leaf, return {"predictions":[]}.`
  );
}

/** Parse the model text into the shared {predictions:[...]} shape. */
function parse(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new EngineError(502, "AgroScan Pro returned an unreadable answer");
  }
  const list = Array.isArray(data.predictions) ? data.predictions : [];
  return {
    predictions: list
      .filter((p) => typeof p.label === "string" && Number.isFinite(Number(p.confidence)))
      .slice(0, 3)
      .map((p) => ({
        label: p.label,
        confidence: Math.min(1, Math.max(0, Number(p.confidence))),
      })),
  };
}

module.exports = {
  id: "gemini",
  label: "AgroScan Pro",
  offline: false,
  tasks: ["disease"],

  available() {
    return apiKey() ? { ok: true } : { ok: false, reason: "API key not set" };
  },

  async predict(_task, file) {
    let res;
    try {
      res = await fetch(`${API}/${modelName()}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: buildPrompt(loadClasses()) },
                { inline_data: { mime_type: file.mimetype, data: file.buffer.toString("base64") } },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new EngineError(502, "AgroScan Pro is unreachable (check internet)");
    }

    if (res.status === 429) throw new EngineError(429, "AgroScan Pro limit reached, try later");
    if (res.status === 400 || res.status === 403) {
      throw new EngineError(502, "AgroScan Pro rejected the request (check API key and model name)");
    }
    if (!res.ok) throw new EngineError(502, `AgroScan Pro error ${res.status}`);

    const body = await res.json();
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
    return parse(text);
  },
};
