import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/gemini-server";
import {
  BrandDnaServiceError,
  extractBrandDnaFromProjectUrl,
} from "@/lib/brand-dna-service";

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Geçersiz istek gövdesi. Lütfen bir web adresi gönderin." },
        { status: 400 }
      );
    }

    const url = typeof body.url === "string" ? body.url : "";
    const extraNotes = typeof body.extraNotes === "string" ? body.extraNotes : "";

    const result = await extractBrandDnaFromProjectUrl(url, extraNotes);

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof BrandDnaServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
