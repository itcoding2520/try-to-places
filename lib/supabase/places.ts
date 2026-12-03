import { createClient } from "@/lib/supabase/server";
import type { Place } from "@/types/place";

export async function getPlaces(): Promise<Place[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("places")
    .select(
      "id, name, specialties, address, place_types, average_dish_price_vnd, status"
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Không thể tải danh sách quán: ${error.message}`);
  }

  return data ?? [];
}