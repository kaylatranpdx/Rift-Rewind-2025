export type Summary = {
    player: string;
    total_games: number;
    win_rate_percent: number;
    average_kda: number;
    average_cs_per_min: number;
    average_gold_per_min: number;
    average_vision_per_min: number;
    roles: Record<string, number>;
    champion_win_rates: Record<string, number>;
    monthly_win_rate: Record<string, number>;
    most_played_champions: { champion: string; games: number }[];
    top_champions_by_mastery: { championName: string; championPoints: number }[];
};