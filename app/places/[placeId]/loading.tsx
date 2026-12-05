export default function LoadingPlaceDetail() {
  return (
    <div aria-busy="true" aria-label="Đang tải quán" className="detail-loading-overlay" role="status">
      <span aria-hidden="true" className="detail-loading-spinner">
        <span /><span /><span /><span />
      </span>
    </div>
  );
}
