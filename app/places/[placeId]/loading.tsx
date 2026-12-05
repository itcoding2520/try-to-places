export default function LoadingPlaceDetail() {
  return (
    <main aria-busy="true" aria-label="Đang tải thông tin quán" className="place-detail-page place-detail-loading">
      <span className="place-detail-loading-back" />
      <section className="place-detail-loading-hero">
        <div className="place-detail-loading-copy">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="place-detail-loading-image" />
      </section>
      <div className="place-detail-loading-tabs"><span /><span /><span /></div>
      <section className="place-detail-loading-panel"><span /><span /><span /><span /></section>
    </main>
  );
}
