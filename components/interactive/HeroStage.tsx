"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import s from "../../app/page.module.css";

interface HeroStageProps {
  readonly children: ReactNode;
}

export function HeroStage({ children }: HeroStageProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div className={s.stage} initial={{ y: 8 }} animate={{ y: 0 }}>
        {children}
      </motion.div>
    </MotionConfig>
  );
}
