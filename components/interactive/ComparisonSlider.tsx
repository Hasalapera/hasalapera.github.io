"use client";

import { useState, type ReactNode } from "react";
import s from "../../app/page.module.css";

interface ComparisonSliderProps {
  readonly photo: ReactNode;
  readonly sketch: ReactNode;
  readonly label: string;
  readonly rectangular?: boolean;
  readonly hint: string;
}

export function ComparisonSlider({ photo, sketch, label, hint, rectangular }: ComparisonSliderProps) {
  const [split, setSplit] = useState(50);

  return (
    <div className={s.reveal} data-screen={rectangular}>
      <div className={s.disc}>{photo}</div>
      <div
        aria-hidden={rectangular ? undefined : true}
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
