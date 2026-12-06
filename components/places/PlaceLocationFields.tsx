"use client";

import { useState } from "react";

type Props = { latitude?: number | null; longitude?: number | null; address?: string | null };

function coordinatesFromText(value: string): [number, number] | null {
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /(?:^|[?&])(?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (!match) continue;
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) return [latitude, longitude];
  }
  return null;
}

export default function PlaceLocationFields({ latitude, longitude, address }: Props) {
  const initial = latitude != null && longitude != null ? `${latitude}, ${longitude}` : "";
  const [value, setValue] = useState(initial);
  const coordinates = coordinatesFromText(value);
  const mapSearch = address?.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`
    : "https://www.google.com/maps";

  return (
    <div className="place-location-fields">
      <label className="place-form-field">
        <span>Vị trí trên bản đồ</span>
        <input
          autoComplete="off"
          inputMode="text"
          name="map_location"
          onChange={(event) => setValue(event.target.value)}
          placeholder="Dán link Google Maps hoặc nhập vĩ độ, kinh độ"
          value={value}
        />
        <input name="latitude" type="hidden" value={coordinates?.[0] ?? ""} />
        <input name="longitude" type="hidden" value={coordinates?.[1] ?? ""} />
        <small>
          {coordinates
            ? `Đã nhận vị trí: ${coordinates[0].toFixed(5)}, ${coordinates[1].toFixed(5)}`
            : value.trim()
              ? "Chưa đọc được tọa độ từ nội dung này. Hãy dán link Google Maps có tọa độ hoặc nhập theo dạng vĩ độ, kinh độ."
              : <>Mở <a href={mapSearch} rel="noreferrer" target="_blank">Google Maps</a>, chọn quán rồi dán link từ thanh địa chỉ hoặc nhập tọa độ theo dạng vĩ độ, kinh độ.</>}
        </small>
      </label>
    </div>
  );
}
