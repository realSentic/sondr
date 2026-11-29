"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

// A template re-mounts on every navigation (a layout does not),
// so this shows a fake loading screen each time a new page loads.
export default function Template({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // pick the duration here, not during render, to avoid hydration mismatches
    const duration = Math.random() < 0.5 ? 500 : 1000;
    const timer = setTimeout(() => setLoading(false), duration);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <AnimatePresence>{loading && <LoadingScreen key="loading" />}</AnimatePresence>
      {children}
    </>
  );
}

function LoadingScreen() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      // 1. background dims
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {/* 2. kaomoji pops out */}
      <motion.div
        className="flex flex-col items-center gap-6"
        initial={{ opacity: 0, scale: 0.4, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.1 }}
      >
        {/* 3. kaomoji acts as the loading wheel: face bobs, swirl eyes spin */}
        <motion.div
          className="flex items-center font-mono text-5xl text-paper sm:text-6xl"
          animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{
            duration: 1.2,
            ease: "easeInOut",
            repeat: Infinity,
            delay: 0.5,
          }}
        >
          <span>(</span>
          <SpinningEye reduceMotion={reduceMotion} />
          <span>&gt;◡&lt;</span>
          <SpinningEye reduceMotion={reduceMotion} />
          <span>)</span>
        </motion.div>

        <p className="flex font-mono text-xs uppercase tracking-widest text-mute">
          Loading
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0.2 }}
              animate={reduceMotion ? undefined : { opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
            >
              .
            </motion.span>
          ))}
        </p>
      </motion.div>
    </motion.div>
  );
}

function SpinningEye({ reduceMotion }: { reduceMotion: boolean | null }) {
  return (
    <motion.span
      className="inline-block"
      animate={reduceMotion ? undefined : { rotate: 360 }}
      transition={{ duration: 0.9, ease: "linear", repeat: Infinity }}
    >
      ๑
    </motion.span>
  );
}