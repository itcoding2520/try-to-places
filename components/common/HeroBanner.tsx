import AddPlaceDialog from "@/components/places/AddPlaceDialog";
import PlacePickerTrigger from "@/components/places/PlacePickerTrigger";

import Link from "next/link";

export default function HeroBanner({ canManagePlaces, canPickPlace, openAddPlaceOnLoad = false }: { canManagePlaces: boolean; canPickPlace: boolean; openAddPlaceOnLoad?: boolean }) {
    return (
        <section className="hero-banner">
            <div>
                <span className="eyebrow">{canManagePlaces ? "Danh sách ăn uống của bạn" : "Góc khám phá quán ngon"}</span>
                <h1>Quán ngon để dành,<br/>hôm nay đi đâu?</h1>
                <p>{canManagePlaces ? "Lưu lại những nơi bạn muốn ghé, món đang thèm và cả quán muốn quay lại. Để lần tới chọn nhanh hơn một chút." : "Khám phá những quán được chia sẻ công khai. Đăng nhập để lưu danh sách quán của riêng bạn."}</p>
                <div className="hero-actions">
                    <PlacePickerTrigger initiallyAvailable={canPickPlace} />
                    {canManagePlaces ? <AddPlaceDialog openOnLoad={openAddPlaceOnLoad} /> : <Link className="btn secondary" href="/login?returnTo=%2F%3Fintent%3Dadd-place">＋ Thêm quán</Link>}
                </div>
            </div>
            <div aria-hidden="true" className="hero-art">
                <span className="hero-art-blob" />
                <span className="hero-art-stroke hero-art-stroke-green" />
                <span className="hero-art-stroke hero-art-stroke-orange" />
                <div className="hero-art-photo hero-art-photo-left" />
                <div className="hero-art-photo hero-art-photo-right" />
                <div className="hero-art-photo hero-art-photo-front" />
            </div>
        </section>
    );
}
