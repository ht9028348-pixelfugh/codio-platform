import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hawbihuiehocabxgxnmf.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const TABLE = "codio_students";

function headers() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get("code") || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "الكود مطلوب" }, { status: 400 });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?code=eq.${encodeURIComponent(code)}&select=*`, { headers: headers(), cache: "no-store" });
    const text = await res.text();
    if (!res.ok) return NextResponse.json({ error: text || `HTTP ${res.status}` }, { status: res.status });
    const rows = text ? JSON.parse(text) : [];
    return NextResponse.json({ student: Array.isArray(rows) && rows.length > 0 ? rows[0] : null });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "خطأ في الاتصال" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
    const text = await res.text();
    if (!res.ok) return NextResponse.json({ error: text || `HTTP ${res.status}` }, { status: res.status });
    const rows = text ? JSON.parse(text) : [];
    return NextResponse.json({ student: Array.isArray(rows) ? rows[0] : null });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "خطأ أثناء الحفظ" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "الكود مطلوب" }, { status: 400 });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?code=eq.${encodeURIComponent(code)}`, { method: "PATCH", headers: headers(), body: JSON.stringify(body) });
    const text = await res.text();
    if (!res.ok) return NextResponse.json({ error: text || `HTTP ${res.status}` }, { status: res.status });
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "خطأ أثناء التحديث" }, { status: 500 });
  }
}
