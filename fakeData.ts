import { DayEntry, ProjectConfig } from "./types";
import { localDateStr } from "./renderer";

export const GITHUB_PROJECT: ProjectConfig = {
  id: "github",
  name: "GitHub",
  color: "#40c463",
  source: "github-repo",
};

export function generateFakeGithubEntries(): DayEntry[] {
  const entries: DayEntry[] = [];
  const today = new Date();
  const start = new Date(today);
  start.setMonth(start.getMonth() - 6);

  const rng = seededRng(today.getFullYear() * 12 + today.getMonth());

  for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    if (rng() < 0.38) {
      entries.push({
        date: localDateStr(d),
        projectId: "github",
        count: Math.ceil(rng() * 9),
      });
    }
  }

  return entries;
}

function seededRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}
