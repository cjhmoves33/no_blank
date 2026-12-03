"use client";

import { Gym, LATE_AFTERNOON } from "@no-blank/gym";
import { catchError } from "next/error";
import { useEffect } from "react";

import { playSound } from "@/audio/play-sound";
import { loadRecordings } from "@/audio/recordings";
import { joltSound, strikeSound } from "@/audio/sounds";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const HideOnError = catchError(() => null);

const PAGE = { background: LATE_AFTERNOON.background };

export function GymScene() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    void loadRecordings();
  }, []);

  return (
    <div className="h-dvh w-full" style={PAGE}>
      <HideOnError>
        <Gym
          reducedMotion={reducedMotion}
          onStrike={(strike) => {
            playSound(strikeSound(strike.strength));
          }}
          onJolt={(jolt) => {
            playSound(joltSound(jolt.strength));
          }}
        />
      </HideOnError>
    </div>
  );
}
