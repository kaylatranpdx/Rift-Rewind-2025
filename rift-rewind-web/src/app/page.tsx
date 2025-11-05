"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const [gameName, setGameName] = useState("");
  const [tagLine, setTagLine] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function go(){
    if (!gameName || !tagLine) {
      setErr("Please enter both Game Name and Tag Line.");
      return;
    }
    setLoading(true);
    setErr(null);
    const result = await fetch(`/api/summary?gameName=${gameName}&tagLine=${tagLine}`);

    if (!result.ok) {
      setErr("Failed to fetch summary. Please check the Game Name and Tag Line.");
      setLoading(false);
      return;
    }
    router.push(`/wrapped/?gameName=${encodeURIComponent(gameName)}&tagLine=${encodeURIComponent(tagLine)}`);
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center">
      <div className="w-full max-x-xl p-8">
        <h1 className="text-4xl font-bold">Rift Rewind </h1>
        <p className="text-neutral-400 mt-2">Your year in League of Legends, wrapped</p>
        <div className="mt-6 flex gap-3">
          <input
            className="bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-2 w-60"
            value={gameName}
            onChange={(e) => setGameName(e.target.value)}
            placeholder="Game Name"
          />
          <input
            className="bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-2 w-60"
            value={tagLine}
            onChange={(e) => setTagLine(e.target.value)}
            placeholder="Tagline (e.g. NA1)"
          />
          <button
            onClick={go}
            disabled={loading}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2"
            >
              {loading ? "Loading..." : "Get my Rift Rewind"}
            </button>
        </div>
        {err && <div className="text-red-400 mt-3">{err}</div>}
      </div>
    </main>
  );
}

