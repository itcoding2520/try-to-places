"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export default function ToastMessage({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timeout = window.setTimeout(onDismiss, 3000);
    return () => window.clearTimeout(timeout);
  }, [onDismiss]);

  if (!mounted) return null;

  return createPortal(
    <div className="site-toast" role="status">
      <span aria-hidden="true" className="site-toast-icon">✓</span>
      <p>{message}</p>
      <button aria-label="Đóng thông báo" onClick={onDismiss} type="button">×</button>
    </div>,
    document.body,
  );
}
