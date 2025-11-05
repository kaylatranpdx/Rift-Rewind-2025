import { Summary } from "./types";

export function radar_data(summary: Summary) {
    return [
        { metric: "Win %",       value: summary.win_rate_percent },
        { metric: "KDA",         value: summary.average_kda * 20 },
        { metric: "CS/Min",      value: summary.average_cs_per_min * 15 },
        { metric: "Gold/Min",    value: summary.average_gold_per_min / 10 },
        { metric: "Vision/Min",  value: summary.average_vision_per_min * 50 },
    ];
}

export function monthly_series(summary: Summary) {
    return Object.entries(summary.monthly_win_rate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, win_rate]) =>({ month, win_rate: Number((win_rate * 100).toFixed(1)) }));
}

export function role_series(summary: Summary) {
    return Object.entries(summary.roles)
    .map(([role, win_rate]) => ({ role, win_rate: +(win_rate * 100).toFixed(1) }));
}

export function title_from_radar(summary: Summary) {
    const radar = radar_data(summary);
    const top = [...radar].sort((a, b) => b.value - a.value).slice(0, 2).map(x=>x.metric);
    const map: Record<string, string> = {
        "Win %": "Clutch",
        "KDA": "Playmaker",
        "CS/Min": "Farmer",
        "Gold/Min": "Economist",
        "Vision/Min": "Visionary"
    };

    //return `${map[top[0]]} ${map[top[1]] ?? ""}`.trim();
    return `${map[top[0]]}`.trim();
}

export function normal_champion_name(name: string) {
    return name.replace(/\s+/g, '').replace(/['.']/g, '');
}

export function get_champ_splash(name: string, skin: number = 0): string {
    const champ = normal_champion_name(name);
    return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champ}_${skin}.jpg`;
}