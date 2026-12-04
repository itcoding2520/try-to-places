import { getPlaces } from "@/lib/supabase/places";

export async function GET(request: Request) {
  const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) {
    return Response.json({ error: "Offset không hợp lệ" }, { status: 400 });
  }
  try {
    return Response.json(await getPlaces(offset), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Không thể tải thêm quán" }, { status: 500 });
  }
}
