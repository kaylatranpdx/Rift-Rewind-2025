#this file is meant to take all of the caches match data and cached champion mastery data and produce aggregated statistics
#and cached for the aws generative ai to use when answering questions about the player's performance
import json
import pandas as pd
import os
from collections import defaultdict, Counter
from datetime import datetime

def aggregate_player_data(puuid, gameName, tagLine):
    filtered_path = f"cache/{gameName}_{tagLine}_filtered_matches.json"
    masteries_path = f"cache/{gameName}_{tagLine}_champion_masteries.json"

    if not os.path.exists(filtered_path):
        print("No match data found. Please run the data fetching first.")
        return
    if not os.path.exists(masteries_path):
        print("No champion mastery data found. Please run the data fetching first.")
        return

    matches = json.load(open(filtered_path))
    masteries = json.load(open(masteries_path))["entries"]

    rows = []

    for match in matches:
        info = match.get("info", {})
        if not info:
            continue
        for p in info.get("participants", []):
            if p.get("puuid") != puuid:
                continue
            rows.append({
                "champion": p["championName"],
                "win": p["win"],
                "role": p["teamPosition"],
                "kills": p["kills"],
                "deaths": p["deaths"],
                "assists": p["assists"],
                "cs": p["totalMinionsKilled"] + p["neutralMinionsKilled"],
                "gold": p["goldEarned"],
                "vision": p["visionScore"],
                "gameLength": info["gameDuration"] / 60,
                "timeStamp": datetime.fromtimestamp(info["gameStartTimestamp"] / 1000),
                "queueId": info.get("queueId", 0)
            })
    if not rows:
        print("No matching player data found in matches.")
        return
    
    df = pd.DataFrame(rows)

    ranked_queues = [420, 440]
    normal_queues = [430, 400]


    ranked_df = df[df['queueId'].isin(ranked_queues)]
    normal_df = df[df['queueId'].isin(normal_queues)]

    def safe_average(series):
        return round(series.mean(), 2) if not series.empty else 0.0
    
    def safe_win(subdf):
        return round(subdf['win'].sum() / len(subdf) * 100, 2) if len(subdf) > 0 else 0.0
    
    summary = {
        "player": f"{gameName}",
        "total_time_mins": round(df['gameLength'].sum(), 2),
        "total_time_hrs": round(df['gameLength'].sum() / 60, 2), 
        "totalGames": len(df),
        "total_wins": int(df['win'].sum()),
        "total_losses": int((~df['win']).sum()),
        "total_ranked": len(ranked_df),
        "ranked_win_rate": safe_win(ranked_df),
        "total_normal": len(normal_df),
        "normal_win_rate": safe_win(normal_df), 
        "win_rate_percent": safe_win(df),
        "average_kda": safe_average((df['kills'] + df['assists']) / df['deaths'].replace(0, 1)),
        "average_cs_per_min": safe_average(df['cs'] / df['gameLength']),
        "average_gold_per_min": safe_average(df['gold'] / df['gameLength']),
        "average_vision_per_min": safe_average(df['vision'] / df['gameLength']),
        "most_played_champions": [
            {"champion": champ, "games": int(count)}
            for champ, count in df['champion'].value_counts().head(5).items()
        ],
        "roles": df.groupby('role')["win"].mean().round(3).to_dict(), 
        "champion_win_rates": df.groupby('champion')["win"].mean().round(3).to_dict(),
        "monthly_win_rate": df.groupby(df['timeStamp'].dt.strftime('%Y-%m'))["win"].mean().round(3).to_dict(),
        "top_champions_by_mastery": sorted(masteries, key=lambda x: x['championPoints'], reverse=True)[:5]
    }
    
    aggregate_path = f"cache/stats_aggregate_{gameName}_{tagLine}.json"
    with open(aggregate_path, 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2)
    return summary
