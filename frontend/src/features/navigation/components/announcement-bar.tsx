"use client";

import { useEffect, useState } from "react";
import { ANNOUNCEMENTS } from "../content";

/** NAV-01: rotating messages; clicking one shows its details. Pauses while hovered or opened. */
export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (paused || open) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length), 5_000);
    return () => clearInterval(timer);
  }, [paused, open]);

  const message = ANNOUNCEMENTS[index];
  return (
    <div
      className="bg-black text-xs font-semibold tracking-wider text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <button
        type="button"
        className="w-full px-4 py-2.5 text-center uppercase hover:underline"
        aria-expanded={open}
        aria-controls="announcement-detail"
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-live="polite">{message.short}</span>
      </button>
      {open && (
        <div
          id="announcement-detail"
          className="border-b border-black bg-white px-4 py-4 text-sm font-normal tracking-normal text-black normal-case"
        >
          <p className="mx-auto max-w-2xl">{message.detail}</p>
        </div>
      )}
    </div>
  );
}
