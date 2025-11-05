import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const CACHE_ROOT = path.resolve(process.cwd(), "../cache");

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const gameName = searchParams.get("gameName");
    const tagLine = searchParams.get("tagLine");

    if (!gameName || !tagLine) {
        return NextResponse.json(
            { error: "Missing gameName or tagLine parameter" },
            { status: 400 }
            );
        }

    const file = path.join(CACHE_ROOT, `stats_aggregate_${gameName}_${tagLine}.json`);

    if (!fs.existsSync(file)) {
        return NextResponse.json(
            { error: "Summary data not found. Please generate summary first." },
            { status: 404 }
            );
        }

    const json_data = JSON.parse(await fs.promises.readFile(file, "utf-8"));
    return NextResponse.json(json_data);
}
