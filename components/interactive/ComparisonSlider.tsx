"use client";

import { useState, type ReactNode } from "react";
import s from "../../app/page.module.css";

interface ComparisonSliderProps {
  readonly photo: ReactNode;
  readonly sketch: ReactNode;
  readonly label: string;
  readonly hint: string;
}

export function ComparisonSlider({ photo, sketch, label, hint }: ComparisonSliderProps) {
  const [split, setSplit] = useState(50);

  return (
    <div className={s.reveal}>
      <div className={s.disc}>{photo}</div>
      <div
        aria-hidden
        className={s.sketch}
        style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
      >
        {sketch}
      </div>
      <div className={s.line} style={{ left: split + "%" }}>
        <span>↔</span>
      </div>
      <input
        aria-label={label}
        type="range"
        min="0"
        max="100"
        value={split}
        onChange={event => setSplit(event.currentTarget.valueAsNumber)}
      />
      <small>{hint}</small>
    </div>
  );
}
