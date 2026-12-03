"use client";

export default function PlacePickerTrigger() {
  return (
    <button
      className="btn primary"
      id="pickBtn"
      onClick={() => window.dispatchEvent(new Event("open-place-picker"))}
      type="button"
    >
      ✦ Chọn giúp mình
    </button>
  );
}
