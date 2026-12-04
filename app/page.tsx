import { Suspense } from "react";
import { connection } from "next/server";
import Footer from "@/components/common/Footer";
import Header from "@/components/common/Header";
import HeroBanner from "@/components/common/HeroBanner";
import PlaceListClient from "@/components/places/PlaceListClient";
import { getPlaces } from "@/lib/supabase/places";
import { createClient } from "@/lib/supabase/server";

type HomeProps = { searchParams: Promise<{ intent?: string | string[]; wishlist?: string | string[] }> };

export default function Home({ searchParams }: HomeProps) {
  return (
    <Suspense fallback={
      <main className="home-shell flex flex-col flex-1 items-center">
        <Header isAuthenticated={false} />
        <p aria-live="polite" className="home-loading">Đang tải danh sách quán…</p>
        <Footer isAuthenticated={false} />
      </main>
    }>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: HomeProps) {
  await connection();
  const params = await searchParams;
  const intent = Array.isArray(params.intent) ? params.intent[0] : params.intent;
  const wishlist = Array.isArray(params.wishlist) ? params.wishlist[0] : params.wishlist;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const isAuthenticated = typeof claimsData?.claims?.sub === "string";

  return (
    <main className="home-shell flex flex-col flex-1 items-center" id="home">
      <Header isAuthenticated={isAuthenticated} />
      <HeroBanner canManagePlaces={isAuthenticated} canPickPlace={isAuthenticated} openAddPlaceOnLoad={isAuthenticated && intent === "add-place"} />
      <Suspense fallback={<section aria-live="polite" className="w-full"><p className="home-loading">Đang tải danh sách quán…</p></section>}>
        <HomePlaces isAuthenticated={isAuthenticated} wishlist={wishlist} />
      </Suspense>
      <Footer isAuthenticated={isAuthenticated} />
    </main>
  );
}

async function HomePlaces({ isAuthenticated, wishlist }: { isAuthenticated: boolean; wishlist?: string | string[] }) {
  const { places, hasMore } = await getPlaces();
  const resumeWishlist = Array.isArray(wishlist) ? wishlist[0] : wishlist;
  return <section className="w-full"><PlaceListClient initialHasMore={hasMore} isAuthenticated={isAuthenticated} places={places} resumeWishlistPlaceId={isAuthenticated ? resumeWishlist : undefined} /></section>;
}
