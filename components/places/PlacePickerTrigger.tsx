"use client";

import { useEffect, useState } from "react";

export default function PlacePickerTrigger({ initiallyAvailable }: { initiallyAvailable: boolean }) {
  const [isAvailable, setIsAvailable] = useState(initiallyAvailable);

  useEffect(() => {
    function syncAvailability(event: Event) {
      setIsAvailable((event as CustomEvent<boolean>).detail);
    }
    window.addEventListener("place-picker-availability", syncAvailability);
    return () => window.removeEventListener("place-picker-availability", syncAvailability);
  }, []);

  if (!isAvailable) return null;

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
