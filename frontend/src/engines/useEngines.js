import { useEffect, useState } from "react";

const FALLBACK = [
  { id: "local", label: "AgroScan", offline: true, tasks: ["disease", "crop", "pest", "weed"], available: true },
];

let cache = null; // fetch the list once per page load

/** Returns the engines reported by GET /api/engines. */
export function useEngines() {
  const [engines, setEngines] = useState(cache ?? FALLBACK);

  useEffect(() => {
    if (cache) return;
    fetch("/api/engines")
      .then((r) => r.json())
      .then((d) => {
        cache = d.engines;
        setEngines(cache);
      })
      .catch(() => {}); // keep the fallback (local engine only)
  }, []);

  return engines;
}
