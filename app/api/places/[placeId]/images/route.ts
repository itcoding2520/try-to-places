import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  const supabase = await createClient();
  const { data: rows, error } = await supabase.from("place_images").select("id, place_id, storage_path, image_type, sort_order").eq("place_id", placeId).order("sort_order");
  if (error) return Response.json({ error: "Không thể tải gallery" }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  const images = rows ?? [];
  if (!images.length) return Response.json({ images: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const { data: signed, error: signedError } = await supabase.storage.from("place-images").createSignedUrls(images.map((image) => image.storage_path), 60 * 60 * 6);
  if (signedError) return Response.json({ error: "Không thể tải gallery" }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  const urls = new Map((signed ?? []).flatMap((image) => image.path && image.signedUrl ? [[image.path, image.signedUrl] as const] : []));
  return Response.json({ images: images.flatMap((image) => { const url = urls.get(image.storage_path); return url ? [{ id: image.id, image_type: image.image_type, sort_order: image.sort_order, url }] : []; }) }, { headers: { "Cache-Control": "private, no-store" } });
}
