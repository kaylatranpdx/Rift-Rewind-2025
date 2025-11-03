import os, time, json, math, asyncio, aiohttp, ssl, certifi
from datetime import datetime, timedelta, timezone
import requests
from dotenv import load_dotenv

load_dotenv()
os.environ["SSL_CERT_FILE"] = certifi.where()
os.environ["REQUESTS_CA_BUNDLE"] = certifi.where()

ssl_context = ssl.create_default_context(cafile=certifi.where())

riot_api_key = os.getenv("riot_api_key")

REGION = "americas"
PLATFORM = "na1"
QUEUE = 420
COUNT = 100

#get player univerally unique identifier from their game name and tag line
def get_puuid(gameName, tagLine, region = REGION):
    url = f"https://{region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine}?api_key={riot_api_key}"
    response = requests.get(url)

    if response.status_code == 200:
        data = response.json()
        return data['puuid']
    else:
        print(f"Error: {response.status_code} - {response.text}")
        return None

#function to define the unix time window for the past year
def get_year_window():
    now = datetime.now()
    start = now - timedelta(days=365)
    return int(start.timestamp()), int(now.timestamp())

#function to fetch all match ids for a given puuid within the past year, queue is set to ranked solo by default
def fetch_match_ids(puuid, queue: int = QUEUE, region: str = REGION):
    start_time, end_time = get_year_window()
    all_ids: list[str] = []
    start_idx = 0

    while True:
        params = {
            "start": start_idx,
            "count": COUNT,
            "startTime": start_time,
            "endTime": end_time
        }
        if queue is not None:
            params["queue"] = queue

        url = f"https://{region}.api.riotgames.com/lol/match/v5/matches/by-puuid/{puuid}/ids"
        response = requests.get(url, headers={"X-Riot-Token": riot_api_key}, params=params, timeout=30)

        if response.status_code == 429:
            retry = int(response.headers.get("Retry-After", 2))
            time.sleep(retry + 1)
            continue
        try:
            response.raise_for_status()
        except requests.HTTPError as e:
            print(f"Error fetching match IDs at start={start_idx}: {e} {response.text[:200]}")
            break

        batch = response.json() or []
        if not isinstance(batch, list):
            print(f"Unexpected ID payload: {type(batch)} -> {batch}")
            break

        if not batch:
            break
        
        all_ids.extend(batch)
        start_idx += COUNT
        time.sleep(0.15)

    return list(dict.fromkeys(all_ids))
    
#async function to fetch details for one single match, handling rate limits
async def fetch_one_match(session: aiohttp.ClientSession, match_id: str, region: str = REGION):
    url = f"https://{region}.api.riotgames.com/lol/match/v5/matches/{match_id}"
    while True:
        async with session.get(url, headers={"X-Riot-Token": riot_api_key}) as response:
            if response.status == 429:
                retry = int(response.headers.get("Retry-After", 2))
                await asyncio.sleep(retry + 1)
                continue
            if response.status >= 400:
                try:
                    text = await response.text()
                except:
                    text = ""
                return {"match_id": match_id, "error": f"{response.status}: {text[:200]}"}
            return await response.json()
            
#async function to fetch all match details concurrently with a limit on concurrency, using aiohttp
async def fetch_all_matches(match_ids, region = REGION, concurrency = 10):
    sem = asyncio.Semaphore(concurrency)
    results = []

    async def worker(mid):
        async with sem:
            return await fetch_one_match(session, mid, region)
    
    ssl_context = ssl.create_default_context(cafile=certifi.where())
    timeout = aiohttp.ClientTimeout(total=1800)
    connector = aiohttp.TCPConnector(ssl=ssl_context, limit=concurrency)
    async with aiohttp.ClientSession(timeout=timeout, connector=connector) as session:
        tasks = [asyncio.create_task(worker(mid)) for mid in match_ids]
        for coro in asyncio.as_completed(tasks):
            result = await coro
            results.append(result)
    return results

#function to get champion mastery entries by puuid
def get_masteries_by_puuid(puuid, platform = PLATFORM):
    url = f"https://{platform}.api.riotgames.com/lol/champion-mastery/v4/champion-masteries/by-puuid/{puuid}?api_key={riot_api_key}"
    response = requests.get(url, headers={"X-Riot-Token": riot_api_key}, timeout=30)
    response.raise_for_status()
    return response.json()

#function to map champion ids to champion names using data dragon provided by riot
def map_champion_id_to_name():
    vs = requests.get("http://ddragon.leagueoflegends.com/api/versions.json", timeout=20).json()
    latest = vs[0]

    champ_data = requests.get(f"http://ddragon.leagueoflegends.com/cdn/{latest}/data/en_US/champion.json", timeout=20).json()["data"]

    id_to_name = {}
    for name, obj in champ_data.items():
        id_to_name[int(obj["key"])] = name
    
    return id_to_name, latest

#function to sort champion masteries and return top N champions with details, in this case top 5 by default
def sort_champion_masteries(puuid, top_n = 5):
    id_to_name, version = map_champion_id_to_name()
    champ_entries = get_masteries_by_puuid(puuid)

    champ_entries.sort(key=lambda x: x.get("championPoints", 0), reverse=True)
    rows = []

    for entry in champ_entries[:top_n]:
        champ_id = entry.get("championId")
        rows.append({
            "championId": champ_id,
            "championName": id_to_name.get(champ_id, "Unknown"),
            "level": entry.get("championLevel"),
            "points": entry.get("championPoints"),
            "lastPlayTime": datetime.fromtimestamp(entry.get("lastPlayTime", 0)/1000, tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
            "tokensEarned": entry.get("tokensEarned", 0),
        })

    return rows, version

#function to write into a cache file and read from it, purpose is because Riot API has rate limits    
def cache_write(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)

def cache_read(path):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return None

def main():
    gameName = input("Enter Riot Game Name: ").strip()
    tagLine = input("Enter Riot Tag Line: ").strip()

    puuid = get_puuid(gameName, tagLine)
    if not puuid:
        print("Failed to retrieve PUUID.")
        return
    
    print(f"PUUID: {puuid}")

    match_ids_cache = f"cache/{gameName}_{tagLine}_match_ids.json"
    os.makedirs("cache", exist_ok=True)

    match_ids = cache_read(match_ids_cache)
    if not match_ids:
        print("Fetching match IDs...")
        match_ids = fetch_match_ids(puuid, queue=QUEUE, region=REGION)
        if match_ids is None:
            match_ids = []
        print(f"Found {len(match_ids)} matches in the past year.")
        cache_write(match_ids_cache, match_ids)
    else:
        print(f"Loaded {len(match_ids)} match IDs from cache.")

    if len(match_ids) == 0:
        print("No matches found, exiting.")
        return

    details_cache = f"cache/{gameName}_{tagLine}_match_details.json"
    details = cache_read(details_cache)
    if not details:
        print("Fetching match details...")
        details = asyncio.run(fetch_all_matches(match_ids, region=REGION, concurrency=8))
        print(f"Fetched {len(details)} match details.")
        cache_write(details_cache, details)
    else:
        print(f"Loaded {len(details)} match details from cache.")

    start_time, end_time = get_year_window()
    filtered = []
    for match in details:
        info = match.get("info", {})
        if not info:
            continue
        timestamp = int(info.get("gameStartTimestamp", 0) / 1000)
        if start_time <= timestamp <= end_time:
            filtered.append(match)

    print(f"Kept {len(filtered)} matches after filtering by date.")
    cache_write(f"cache/{gameName}_{tagLine}_filtered_matches.json", filtered)
    print("Done, results saved.")


if __name__ == "__main__":
    main()