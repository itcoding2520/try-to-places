"use client";
import Link from "next/link";
export default function PlaceDetailError({ reset }: { reset: () => void }) {
  return <main className="place-detail-page"><h1>Chưa tải được quán</h1><p>Kiểm tra kết nối rồi thử lại nhé.</p><button className="btn primary" onClick={reset}>Thử lại</button><Link className="detail-back" href="/">← Về danh sách quán</Link></main>;
}
