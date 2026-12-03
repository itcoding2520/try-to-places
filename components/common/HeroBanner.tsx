import AddPlaceDialog from "@/components/places/AddPlaceDialog";
import PlacePickerTrigger from "@/components/places/PlacePickerTrigger";

export default function HeroBanner() {
    return (
        <section className="hero-banner">
            <div>
                <span className="eyebrow">Danh sách ăn uống của bạn</span>
                <h1>Quán ngon để dành, hôm nay đi đâu?</h1>
                <p>Lưu lại những nơi bạn muốn ghé, món đang thèm và cả quán muốn quay lại. Để lần tới chọn nhanh hơn một chút.</p>
                <div className="hero-actions">
                    <PlacePickerTrigger />
                    <AddPlaceDialog />
                </div>
            </div>

        </section>
    );
}
