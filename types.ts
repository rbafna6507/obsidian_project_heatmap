export interface DayEntry {
  date: string; // YYYY-MM-DD
  projectId: string;
  count: number;
}

export interface ManualEntry {
  date: string;
  projectId: string;
  count: number;
  description: string;
}

export interface ProjectConfig {
  id: string;
  name: string;
  color: string;
  source: "github-repo" | "manual";
  githubRepo?: string; // "owner/repo"
}

export interface GitHubRepoContrib {
  name: string;      // "owner/repo"
  isPrivate: boolean;
  count: number;     // commits on that day
}

export interface HeatmapSettings {
  githubToken: string;
  githubUsername: string;
  githubColor: string;
  githubLastFetched: number;
  githubCache: { date: string; count: number; repos: GitHubRepoContrib[] }[];
  projects: ProjectConfig[];
  manualEntries: ManualEntry[];
  displayYear: number;
}
