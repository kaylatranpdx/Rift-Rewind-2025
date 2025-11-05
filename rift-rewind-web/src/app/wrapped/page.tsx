"use client";
import { use, useEffect, useMemo, useState, } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Summary } from "@/src/lib/types";
import { radar_data, monthly_series, role_series, title_from_radar, normal_champion_name, get_champ_splash } from "@/src/lib/wrapped_logic";
import { LineChart, Line, Legend, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";

const variants = { enter:{opacity:0, y:20}, center:{opacity:1, y:0}, exit:{opacity:0, y:-20} };

function ChampionCarousel({ champs }: { champs: any[] }) {
  const [index, setIndex] = useState(0);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual || champs.length <= 1) return;
    const t = setInterval(() => {
      setIndex((i) => (i + 1) % champs.length);
    }, 4000);
    return () => clearInterval(t);
  }, [manual, champs.length]);

  if (!champs || champs.length === 0) return null;

  const current = champs[index];
  const name = current.championName ?? current.champion ?? "Unknown";
  const splash = get_champ_splash(name, 0);

  return (
    <div className="relative w-full flex flex-col items-center mt-12">
      <div className="relative w-[700px] max-w-[95vw] h-[370px] overflow-hidden rounded-2xl shadow-xl">
        <AnimatePresence mode="wait">
            <motion.img
                key={`${name}-${index}`}
                src={splash}
                alt={name}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 0.95 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.8 }}
                className="object-cover w-full h-full"
            />
        </AnimatePresence>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 text-center">
          <div className="text-2xl font-bold text-white drop-shadow">{name}</div>
          <div className="text-neutral-300 mt-1">
            {current.championPoints?.toLocaleString() ?? 0} mastery points
            {current.games && <> • {current.games} games</>}
            {current.winRate && <> • {(current.winRate * 100).toFixed(1)}% WR</>}
          </div>
        </div>

        <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-2">
          <button
            onClick={() => {
              setManual(true);
              setIndex((i) => (i - 1 + champs.length) % champs.length);
            }}
            className="rounded-full bg-black/50 hover:bg-black/70 text-white px-3 py-2"
          >
            ‹
          </button>
          <button
            onClick={() => {
              setManual(true);
              setIndex((i) => (i + 1) % champs.length);
            }}
            className="rounded-full bg-black/50 hover:bg-black/70 text-white px-3 py-2"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Wrapped() {
    const searchParams = useSearchParams();
    const gameName = searchParams.get("gameName") || "";
    const tagLine = searchParams.get("tagLine") || "";
    const [data, setData] = useState<Summary | null>(null);
    const[i, setI] = useState(0);

    useEffect(() => {
        (async () => {
            const res = await fetch(`/api/summary?gameName=${encodeURIComponent(gameName)}&tagLine=${encodeURIComponent(tagLine)}`);
            if (res.ok) setData(await res.json());
        })();
    },[gameName, tagLine]);

    const slides = useMemo(() => [
        (summary: Summary) => (
            <div className="h-full w-full flex flex-col justify-center">
                <div className="text-5xl font-bold mt-3"> Welcome to your Rift Rewind, </div>
                <div className="text-5xl font-bold mt-3"> {summary.player} </div>
            </div>
        ),

        (summary: Summary) => (
            <div className="h-full w-full flex flex-col justify-center">
                <div className="text-5xl mt-4">In the past year,<span className="font-semibold"></span></div>
                <div className="text-4xl mt-4">You played <span className="text-emerald-400 font-semibold">{summary.totalGames}</span> games.</div>
            </div>
        ),
        (summary: Summary) => (
            <div className="h-full w-full flex flex-col justify-center">
                <div className="text-5xl mt-4">Out of <span className="text-emerald-400 font-semibold">{summary.totalGames}</span> games,</div>
                <div className="text-4xl mt-4">You lost <span className="text-red-400 font-semibold">{summary.total_losses}</span> of your games.</div>
            </div>
        ),
        (summary: Summary) => (
            <div className="h-full w-full flex flex-col justify-center">
                <div className="text-5xl mt-4">But! You won <span className="text-emerald-400 font-semibold">{summary.total_wins}</span> of your games!</div>
            </div>
        ),
        (summary: Summary) => (
            <div className="h-full w-full flex flex-col justify-center">
                <div className="text-5xl mt-4">That's a <span className="text-emerald-400 font-semibold">{summary.win_rate_percent}%</span> win rate!</div>
            </div>
        ),

        (summary: Summary) => (
            <div className="h-full w-full">
                <div className="h-72 ">
                    <ResponsiveContainer>
                        <BarChart data={role_series(summary)}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="role" tick={{ fill: "white", fontWeight:600}} />
                            <YAxis domain={[0, 100]} tick={{ fill: "white", fontWeight:600}}/>
                            <Tooltip
                                cursor={{ fill: "transparent" }}
                                contentStyle={{
                                backgroundColor: "#6d6d70",
                                border: "1px solid #3f3f46",
                                borderRadius: "8px",
                                color: "#fff"
                            }}/>
                            <Bar dataKey="win_rate" name="Win Rate %" fill="#b5b5c7" background={false} activeBar={false}/>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="text-xl font-semibold">
                    You truly excelled in the <span className="text-indigo-400">{Object.entries(summary.roles).sort((a,b)=>b[1]-a[1])[0][0]}</span> lane
                    with a win rate of <span className="text-emerald-400">{(Object.entries(summary.roles).sort((a,b)=>b[1]-a[1])[0][1]*100).toFixed(1)}%</span>!
                    <div className="text-xl font-semibold"> That's impressive!</div>
                </div>
            </div>
        ),
        (summary: Summary) => (
            <div className="h-full w-full">
                <div className="text-xl font-semibold mb-3">Your win rate over the year</div>
                <div className="h-72">
                    <ResponsiveContainer>
                        <LineChart data={monthly_series(summary)}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" type="category" interval={0} tick={{ fill: "white", fontWeight:500}}/>
                            <YAxis domain={[0, 100]} tick={{ fill: "white", fontWeight:500}}/>
                            <Tooltip
                                cursor={{ fill: "transparent" }}
                                contentStyle={{
                                backgroundColor: "#6d6d70",
                                border: "1px solid #3f3f46",
                                borderRadius: "8px",
                                color: "#fff"
                            }}/>
                            <Line
                                type="monotone"
                                dataKey="win_rate"
                                name="Win Rate %"
                                stroke="#f7f7fa"
                                activeDot={{ r: 6, fill: "#22c55e", stroke: "#22c55e" }}/>
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        ),
        (summary: Summary) => (
            <div className="h-full w-full">
                <div className="text-xl font-semibold mb-3">Your League of Legends archetype is <span className="text-neutral-100 font-semibold">{title_from_radar(summary)}!</span></div>
                <div className="h-80">
                    <ResponsiveContainer>
                        <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radar_data(summary)}>
                            <PolarGrid/><PolarAngleAxis dataKey="metric"/><PolarRadiusAxis/>
                            <Radar name="You" dataKey="value"/>
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
                <div className="text-xl font-semibold mb-3">You were able to farm <span className="text-neutral-100 font-semibold">{summary.average_cs_per_min} minions per minute!</span></div>
            </div>
        ),
        (summary: Summary) => (
            <ChampionCarousel champs={summary.top_champions_by_mastery ?? []} />
        ),
    ],
    []
  );

    if (!data) return <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center">Loading...</div>;

    return (
        <main className="relative min-h-screen w-full flex flex-col items-center justify-center text-center bg-cover bg-center">
            <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/summoners_rift.jpg')" }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
            </div>
            <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center">
                <div className="w-[960px] h-[540px] relative overflow-hidden rounded-3xl border border-neutral-800">
                    <AnimatePresence mode="wait">
                        <motion.div key={i} variants={variants} initial="enter" animate="center" exit="exit" transition={{duration:0.35}} className="absolute inset-0 p-10">
                            {slides[i](data)}
                        </motion.div>
                    </AnimatePresence>
                    <div className="absolute bottom-4 left-0 right-0 flex items-center justify-between px-6">
                        <button onClick={() => setI(v=>Math.max(v - 1, 0))} className="px-4 py-2 rounded-xl bg-neutral-900 border border-neutral-700">Back</button>
                        <div className="flex gap-2">{slides.map((_, idx)=><div key={idx} className={`h-2 w-2 rounded-full ${idx===i?'bg-indigo-500':'bg-neutral-700'}`}/>)}</div>
                        <button onClick={() => setI(v=>Math.min(v + 1, slides.length - 1))} className="px-4 py-2 rounded-xl bg-indigo-700">Next</button>
                    </div>
                </div>
            </div>
        </main>
    );
}