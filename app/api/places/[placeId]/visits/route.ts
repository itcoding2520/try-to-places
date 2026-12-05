import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { uuidPattern } from "@/lib/places/status";

type Context = { params: Promise<{ placeId: string }> };
const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const fail = (error: string, status = 400) => Response.json({ error }, { status });

async function getOwner(placeId: string) {
  if (!uuidPattern.test(placeId)) return null;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from("places").select("id").eq("id", placeId).eq("user_id", user.id).maybeSingle();
  return data ? { db, userId: user.id } : null;
}

async function saveVisit(request: Request, context: Context, editing: boolean) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return fail("Yêu cầu không hợp lệ.", 403);
  const { placeId } = await context.params;
  const owner = await getOwner(placeId);
  if (!owner) return fail("Bạn không có quyền ghi lịch sử cho quán này.", 403);
  const { db, userId } = owner;
  let form: FormData;
  try { form = await request.formData(); } catch { return fail("Dữ liệu không hợp lệ."); }
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const id = editing ? field("id") : crypto.randomUUID();
  if (!uuidPattern.test(id)) return fail("Lần ghé không hợp lệ.");
  const date = field("visited_at");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(`${date}T12:00:00+07:00`).toISOString().slice(0, 10) !== date || date > today) return fail("Chọn ngày ghé hợp lệ, không sau hôm nay.");
  const cost = field("amount_spent_vnd");
  if (cost && (!/^\d+$/.test(cost) || Number(cost) > 2147483647)) return fail("Chi phí phải là số nguyên từ 0 đến 2.147.483.647đ.");
  const notes = field("notes");
  const dishes = field("dishes_to_order");
  if (notes.length > 3000 || dishes.length > 1000) return fail("Ghi chú hoặc món nên gọi quá dài.");
  const ratings = ["food_rating", "value_rating", "atmosphere_rating"] as const;
  if (ratings.some((key) => field(key) && !/^[1-5]$/.test(field(key)))) return fail("Điểm đánh giá phải từ 1 đến 5.");
  const files = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
  if (files.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024 || files.length > 5 || files.some((file) => !extensions[file.type] || file.size > 2 * 1024 * 1024)) return fail("Chọn tối đa 5 ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 2 MB và tổng tối đa 4 MB.");
  if (editing) {
    const { data } = await db.from("place_visits").select("id").eq("id", id).eq("place_id", placeId).eq("user_id", userId).maybeSingle();
    if (!data) return fail("Không tìm thấy lần ghé.", 404);
  }
  const uploaded: string[] = [];
  const cleanUp = async () => {
    // The RPC rolls back metadata on failure; remove the staged files too.
    if (uploaded.length) await db.storage.from("place-images").remove(uploaded);
  };
  try {
    const row = {
      visited_at: `${date}T12:00:00+07:00`, status: "completed",
      amount_spent_vnd: cost ? Number(cost) : null, notes: notes || null,
      dishes_to_order: dishes || null,
      ...Object.fromEntries(ratings.map((key) => [key, field(key) ? Number(field(key)) : null])),
    };
    // Upload first; no visit is created if a file fails.
    for (const file of files) {
      const path = `${userId}/visits/${id}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const { error } = await db.storage.from("place-images").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error("upload");
      uploaded.push(path);
    }
    const { error } = await db.rpc("save_place_visit", {
      p_id: id, p_place_id: placeId, p_edit: editing, p_data: row, p_paths: uploaded,
    });
    if (error) throw new Error("save");
    revalidatePath(`/places/${placeId}`);
    revalidateTag("public-places", { expire: 0 });
    return Response.json({ success: true });
  } catch {
    await cleanUp();
    return fail("Không thể lưu lần ghé. Vui lòng thử lại.", 500);
  }
}

export const POST = (request: Request, context: Context) => saveVisit(request, context, false);
export const PATCH = (request: Request, context: Context) => saveVisit(request, context, true);

export async function DELETE(request: Request, context: Context) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return fail("Yêu cầu không hợp lệ.", 403);
  const { placeId } = await context.params;
  const owner = await getOwner(placeId);
  if (!owner) return fail("Bạn không có quyền xóa lịch sử này.", 403);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!uuidPattern.test(id)) return fail("Lần ghé không hợp lệ.");
  const { db, userId } = owner;
  const { data: visit } = await db.from("place_visits").select("id").eq("id", id).eq("place_id", placeId).eq("user_id", userId).maybeSingle();
  if (!visit) return fail("Không tìm thấy lần ghé.", 404);
  const { data: images, error: lookupError } = await db.from("place_visit_images").select("storage_path").eq("place_visit_id", id).eq("user_id", userId);
  if (lookupError) return fail("Chưa tải đủ ảnh để xóa.", 500);
  if (images?.length) {
    const { error } = await db.storage.from("place-images").remove(images.map((image) => image.storage_path));
    if (error) return fail("Chưa xóa được ảnh. Lần ghé vẫn được giữ lại.", 500);
  }
  const { data, error } = await db.from("place_visits").delete().eq("id", id).eq("user_id", userId).eq("place_id", placeId).select("id").maybeSingle();
  if (error || !data) return fail("Không thể xóa lần ghé. Vui lòng thử lại.", 500);
  revalidatePath(`/places/${placeId}`);
  revalidateTag("public-places", { expire: 0 });
  return Response.json({ success: true });
}
