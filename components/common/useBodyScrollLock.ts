"use client";

import { useEffect } from "react";

type ScrollStyles = {
  scrollY: number;
  rootOverflow: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyOverflow: string;
};

let activeLocks = 0;
let savedStyles: ScrollStyles | null = null;

function acquireBodyScrollLock() {
  const root = document.documentElement;
  const body = document.body;

  if (activeLocks === 0) {
    savedStyles = {
      scrollY: window.scrollY,
      rootOverflow: root.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
    };

    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${savedStyles.scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
  }

  activeLocks += 1;

  return () => {
    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks !== 0 || !savedStyles) return;

    const previous = savedStyles;
    savedStyles = null;
    root.style.overflow = previous.rootOverflow;
    body.style.position = previous.bodyPosition;
    body.style.top = previous.bodyTop;
    body.style.left = previous.bodyLeft;
    body.style.right = previous.bodyRight;
    body.style.width = previous.bodyWidth;
    body.style.overflow = previous.bodyOverflow;
    window.scrollTo(0, previous.scrollY);
  };
}

export function useBodyScrollLock(isOpen: boolean) {
  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);
}
