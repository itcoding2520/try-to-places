import { Suspense } from "react";
import Footer from "@/components/common/Footer";
import Header from "@/components/common/Header";
import HeroBanner from "@/components/common/HeroBanner";
import { PlaceList } from "@/components/places/PlaceList";

export default function Home() {
  return (
    <main className="flex flex-col flex-1 items-center justify-center">
      <Header />
      <HeroBanner />
      <Suspense fallback={
        <section className="sectionhead flex flex-1 w-full flex-col items-center justify-between py-10 sm:items-start">
          <h3>Danh sách của mình</h3>
          <p>Đang tải danh sách quán…</p>
        </section>
      }>
        <PlaceList />
      </Suspense>
      <Footer />
    </main>
  );
}
