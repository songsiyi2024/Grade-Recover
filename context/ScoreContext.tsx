'use client';

import { createContext, useContext, useState } from "react";
import { checkScore, type ParseResult } from "@/lib/scoreParser";

type Transcript = ParseResult & { source: "示例成绩" | "粘贴导入" | "校内门户" | "医学部" | "混合查询" };

type ScoreContextValue = {
  result: Transcript | null;
  show: (value: Transcript | null) => void;
  tamper: (index: number, value: string) => void;
  untamper: (index: number) => void;
  reset: () => void;
};

const ScoreContext = createContext<ScoreContextValue | undefined>(undefined);

export function ScoreProvider({ children }: { children: React.ReactNode }) {
  const [result, show] = useState<Transcript | null>(null);
  function change(index?: number, value?: string) {
    show(previous => previous && ({
      ...previous,
      courses: previous.courses.map((course, i) => {
        if (index !== undefined && i !== index) return course;
        const score = value?.trim().toUpperCase();
        if (score && !checkScore(score)) return course;
        return { ...course, score: score || course.trueScore };
      }),
    }));
  }
  return (
    <ScoreContext.Provider value={{ result, show, tamper: change, untamper: change, reset: () => change() }}>
      {children}
    </ScoreContext.Provider>
  );
}

export function useScoreContext() {
  const context = useContext(ScoreContext);
  if (!context) throw new Error("Missing ScoreProvider");
  return context;
}
