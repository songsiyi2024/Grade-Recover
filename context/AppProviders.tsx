'use client';

import { GradePresetProvider } from "@/context/GradePresetContext";
import { OptionsProvider } from "@/context/OptionsContext";
import { ScoreProvider } from "@/context/ScoreContext";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ScoreProvider>
      <GradePresetProvider>
        <OptionsProvider>{children}</OptionsProvider>
      </GradePresetProvider>
    </ScoreProvider>
  );
}
