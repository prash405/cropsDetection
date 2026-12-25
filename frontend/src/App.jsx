import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Leaf, UploadCloud, ScanLine, AlertTriangle, RotateCcw } from "lucide-react";
import EngineSelect from "./engines/EngineSelect";
import { useEngines } from "./engines/useEngines";

const TABS = [
  { id: "disease", label: "Disease", ready: true },
  { id: "crop", label: "Crop Type", ready: true },
  { id: "pest", label: "Pest / Weed", ready: false },
];

export default function App() {
  const [tab, setTab] = useState("disease");

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-neon/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-cyan-glow/10 blur-[140px]" />

      <main className="relative mx-auto max-w-3xl px-5 py-12">
        <header className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl glass">
            <Leaf className="text-neon" />
          </div>
          <h1 className="font-display text-4xl font-bold tracking-widest">
            AGRO<span className="text-neon">SCAN</span> AI
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Neural crop diagnostics. Upload a photo, get an instant analysis.
          </p>
        </header>

        <nav className="glass mx-auto mb-8 flex w-fit gap-1 rounded-full p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative rounded-full px-5 py-2 text-sm transition ${
                tab === t.id ? "text-black" : "text-slate-300 hover:text-white"
              }`}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="pill"
                  className="absolute inset-0 rounded-full bg-neon"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </nav>

        <AnimatePresence mode="wait">
          <motion.section
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
          >
            {tab === "disease" ? (
              <Analyzer key="disease" endpoint="/api/disease" />
            ) : tab === "crop" ? (
              <Analyzer key="crop" endpoint="/api/crop" />
            ) : (
              <PestWeed />
            )}
          </motion.section>
        </AnimatePresence>
      </main>
    </div>
  );
}

function PestWeed() {
  const [kind, setKind] = useState("pest");
  return (
    <div>
      <div className="mb-4 flex justify-center gap-2 text-sm">
        {["pest", "weed"].map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`rounded-full border px-4 py-1.5 capitalize transition ${
              kind === k
                ? "border-neon bg-neon/15 text-neon"
                : "border-white/15 text-slate-400 hover:text-white"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <Analyzer
        key={kind}
        endpoint={`/api/${kind}`}
        title={`Drop a field photo to detect ${kind}s`}
      />
    </div>
  );
}

function Analyzer({ endpoint, title = "Drop a leaf image or click to upload" }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [drag, setDrag] = useState(false);
  const [engine, setEngine] = useState("local");
  const engines = useEngines();
  const task = endpoint.split("/").pop(); // "/api/disease" -> "disease"

  function pick(f) {
    if (!f) return;
    if (!["image/jpeg", "image/png"].includes(f.type)) {
      setError("Please choose a JPEG or PNG image.");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB.");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResult(null);
    setError(null);
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
  }

  async function analyze() {
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("image", file);
      const res = await fetch(`${endpoint}?engine=${engine}`, { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Analysis failed");
      setResult(data.predictions ?? data.detections ?? []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass rounded-3xl p-6">
      <EngineSelect
        engines={engines}
        task={task}
        value={engine}
        onChange={setEngine}
        disabled={loading}
      />
      {!preview ? (
        <div
          onClick={() => inputRef.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 transition ${
            drag ? "border-neon bg-neon/10" : "border-white/15 hover:border-neon/60"
          }`}
        >
          <UploadCloud size={44} className="mb-3 text-neon" />
          <p className="font-medium">{title}</p>
          <p className="mt-1 text-xs text-slate-500">JPEG or PNG, up to 5 MB</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png"
            hidden
            onChange={(e) => pick(e.target.files[0])}
          />
        </div>
      ) : (
        <div>
          <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl">
            <img src={preview} alt="Preview" className="block max-h-96 max-w-full object-contain" />
            {result &&
              result.map(
                (d, i) =>
                  d.box && (
                    <div
                      key={i}
                      className="pointer-events-none absolute border-2 border-neon shadow-[0_0_10px_rgba(57,255,156,0.8)]"
                      style={{
                        left: `${d.box[0] * 100}%`,
                        top: `${d.box[1] * 100}%`,
                        width: `${(d.box[2] - d.box[0]) * 100}%`,
                        height: `${(d.box[3] - d.box[1]) * 100}%`,
                      }}
                    >
                      <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-neon px-1 text-[10px] font-semibold text-black">
                        {d.label.replace(/_+/g, " ")} {(d.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  )
              )}
            {loading && <div className="scan-line" />}
          </div>
          <div className="mt-5 flex justify-center gap-3">
            <button
              onClick={analyze}
              disabled={loading}
              className="flex items-center gap-2 rounded-full bg-neon px-6 py-2.5 font-semibold text-black shadow-[0_0_24px_rgba(57,255,156,0.5)] transition hover:brightness-110 disabled:opacity-50"
            >
              <ScanLine size={18} />
              {loading ? "Analyzing..." : "Analyze"}
            </button>
            <button
              onClick={reset}
              disabled={loading}
              className="glass flex items-center gap-2 rounded-full px-5 py-2.5 text-sm hover:bg-white/10"
            >
              <RotateCcw size={16} /> Reset
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {result && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 space-y-3">
          {result.length === 0 && (
            <p className="text-center text-sm text-slate-400">Nothing detected in this image.</p>
          )}
          {result.slice(0, 8).map((p, i) => (
            <div key={`${p.label}-${i}`}>
              <div className="mb-1 flex justify-between text-sm">
                <span className={i === 0 ? "font-semibold text-neon" : "text-slate-300"}>
                  {p.label.replace(/_+/g, " ")}
                </span>
                <span className="text-slate-400">{(p.confidence * 100).toFixed(1)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${p.confidence * 100}%` }}
                  transition={{ duration: 0.8, delay: i * 0.1 }}
                  className={`h-full rounded-full ${i === 0 ? "bg-neon" : "bg-cyan-glow/60"}`}
                />
              </div>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
