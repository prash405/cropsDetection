/**
 * Gemini engine: Google's multimodal LLM (online, needs an API key).
 *
 * Tasks:
 *   disease  leaf disease. Labels follow our class list (e.g. "Tomato___Late_blight").
 *   crop     crop type, e.g. "Tomato".
 *   pest     insects and pests with boxes. Any common English name is allowed.
 *   weed     weeds with boxes. Any common English name is allowed.
 *
 * The confidence numbers are what the model says about itself. They are not
 * calibrated probabilities like the ones from the local model.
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

const PEST_HINT = [
  "Ants", "Bees", "Beetles", "Caterpillars", "Earthworms", "Earwigs",
  "Grasshoppers", "Moths", "Slugs", "Snails", "Wasps", "Weevils",
];

const apiKey = () => process.env.GEMINI_API_KEY || process.env.api_key_gemini;
const modelName = () => process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

function loadClasses() {
  try {
    return JSON.parse(fs.readFileSync(CLASSES_FILE, "utf8"));
  } catch {
    return [];
  }
}

/** Crop names from the disease class list: "Tomato___Late_blight" -> "Tomato". */
function cropNames(classes) {
  const names = classes.map((c) => (c.includes("___") ? c.split("___")[0] : c.split("_")[0]).replace(/_/g, " "));
  return [...new Set(names)];
}

const SHAPE_PRED = `Return JSON only: {"predictions":[{"label":string,"confidence":number}]} with at most 3 items sorted by confidence, confidence between 0 and 1. `;
const SHAPE_DET =
  `Return JSON only: {"detections":[{"label":string,"confidence":number,"box_2d":[ymin,xmin,ymax,xmax]}]} ` +
  `with at most 20 items. box_2d uses whole numbers from 0 to 1000, relative to the image size ` +
  `(0,0 is the top-left corner). Confidence is between 0 and 1. `;

function buildPrompt(task, classes) {
  if (task === "disease") {
    const known = classes.length
      ? `Choose labels from this list when one fits, copying the spelling exactly:\n${classes.join("\n")}\n` +
        `If none fits, use a short English label starting with "Other: ".\n`
      : "";
    return (
      `You are a plant pathologist. Look at the leaf photo and identify the crop and its disease (or healthy).\n` +
      known +
      SHAPE_PRED +
      `If the image is not a plant leaf, return {"predictions":[]}.`
    );
  }
  if (task === "crop") {
    const known = classes.length ? `Prefer one of these names when it fits: ${cropNames(classes).join(", ")}.\n` : "";
    return (
      `You are an agronomist. Identify which crop plant is shown in the photo.\n` +
      known +
      `Use a short English crop name as the label. ` +
      SHAPE_PRED +
      `If the image shows no crop plant, return {"predictions":[]}.`
    );
  }
  if (task === "pest") {
    return (
      `You are an entomologist. Find every insect or other crop pest (for example aphids, whiteflies, ` +
      `caterpillars, beetles, snails) that is clearly visible in this field or leaf photo.\n` +
      `Use a short common English name as the label. Prefer one of these when it fits: ${PEST_HINT.join(", ")}.\n` +
      SHAPE_DET +
      `If there are none, return {"detections":[]}.`
    );
  }
  return (
    `You are a weed scientist. Find every weed plant (a plant that is not the main crop) that is clearly ` +
    `visible in this field photo.\n` +
    `Use a short common English name as the label (for example "Bindweed", "Crabgrass", "Pigweed"). ` +
    `If you cannot name the species, use "Weed".\n` +
    SHAPE_DET +
    `If there are none, return {"detections":[]}.`
  );
}

function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new EngineError(502, "AgroScan Pro returned an unreadable answer");
  }
}

const clamp01 = (n) => Math.min(1, Math.max(0, n));

/** Parse the model text into the shared {predictions:[...]} shape. */
function parsePredictions(text) {
  const data = readJson(text);
  const list = Array.isArray(data.predictions) ? data.predictions : [];
  return {
    predictions: list
      .filter((p) => typeof p.label === "string" && Number.isFinite(Number(p.confidence)))
      .slice(0, 3)
      .map((p) => ({ label: p.label, confidence: clamp01(Number(p.confidence)) })),
  };
}

/** Parse the model text into {detections:[{label,confidence,box:[x1,y1,x2,y2]}]} (box as 0..1 fractions). */
function parseDetections(text) {
  const data = readJson(text);
  const list = Array.isArray(data.detections) ? data.detections : [];
  const detections = [];
  for (const d of list) {
    const b = d.box_2d;
    if (typeof d.label !== "string" || !Array.isArray(b) || b.length !== 4) continue;
    const [ymin, xmin, ymax, xmax] = b.map((v) => clamp01(Number(v) / 1000));
    if (![ymin, xmin, ymax, xmax].every(Number.isFinite) || xmax <= xmin || ymax <= ymin) continue;
    const conf = Number(d.confidence);
    detections.push({
      label: d.label,
      confidence: Number.isFinite(conf) ? clamp01(conf) : 0.5,
      box: [xmin, ymin, xmax, ymax].map((v) => Math.round(v * 10000) / 10000),
    });
  }
  detections.sort((a, b) => b.confidence - a.confidence);
  return { detections: detections.slice(0, 20), count: detections.length };
}

module.exports = {
  id: "gemini",
  label: "AgroScan Pro",
  offline: false,
  tasks: ["disease", "crop", "pest", "weed"],

  available() {
    return apiKey() ? { ok: true } : { ok: false, reason: "API key not set" };
  },

  async predict(task, file) {
    let res;
    try {
      res = await fetch(`${API}/${modelName()}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: buildPrompt(task, loadClasses()) },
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
    return task === "pest" || task === "weed" ? parseDetections(text) : parsePredictions(text);
  },
};
