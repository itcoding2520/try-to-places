import { getPlaces } from "@/lib/supabase/places";
import { connection } from "next/server";
import PlaceListClient from "./PlaceListClient";

export async function PlaceList() {
  // Supabase session and data are request-specific; defer this subtree from prerendering.
  await connection();
  const { places, isAuthenticated } = await getPlaces();

  return <div className="w-full"><PlaceListClient isAuthenticated={isAuthenticated} places={places} /></div>;
}
