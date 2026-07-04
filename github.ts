import { requestUrl } from "obsidian";
import { DayEntry, GitHubRepoContrib } from "./types";

const QUERY = `
query($username: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $username) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          nameWithOwner
          isPrivate
        }
        contributions(first: 100) {
          nodes {
            occurredAt
            commitCount
          }
        }
      }
    }
  }
}`;

export interface GitHubDay {
  date: string;
  count: number;           // total contributions (calendar — includes PRs, issues, etc.)
  repos: GitHubRepoContrib[]; // per-repo commit breakdown, sorted by count desc
}

export async function fetchGithubContributions(
  token: string,
  username: string,
  from: Date,
  to: Date
): Promise<GitHubDay[]> {
  const resp = await requestUrl({
    url: "https://api.github.com/graphql",
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { username, from: from.toISOString(), to: to.toISOString() },
    }),
  });

  if (resp.status !== 200) throw new Error(`GitHub API ${resp.status}`);
  const json = resp.json;
  if (json.errors) throw new Error(json.errors[0]?.message ?? "GitHub API error");

  const collection = json.data?.user?.contributionsCollection;
  if (!collection) throw new Error("Unexpected GitHub API response shape");

  // Total contributions per day from the calendar
  const totalByDate = new Map<string, number>();
  for (const week of collection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      if (day.contributionCount > 0) totalByDate.set(day.date, day.contributionCount);
    }
  }

  // Per-repo commit breakdown
  const reposByDate = new Map<string, GitHubRepoContrib[]>();
  for (const rc of collection.commitContributionsByRepository) {
    const name: string = rc.repository.nameWithOwner;
    const isPrivate: boolean = rc.repository.isPrivate;
    for (const node of rc.contributions.nodes) {
      const date: string = node.occurredAt.slice(0, 10); // ISO → YYYY-MM-DD
      if (!reposByDate.has(date)) reposByDate.set(date, []);
      reposByDate.get(date)!.push({ name, isPrivate, count: node.commitCount });
    }
  }

  // Sort repos within each day by commit count descending
  for (const repos of reposByDate.values()) {
    repos.sort((a, b) => b.count - a.count);
  }

  // Union of dates from both sources
  const allDates = new Set([...totalByDate.keys(), ...reposByDate.keys()]);
  return [...allDates]
    .map((date) => ({
      date,
      count: totalByDate.get(date) ?? 0,
      repos: reposByDate.get(date) ?? [],
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Convert fetched GitHub days to flat DayEntry[] for the heatmap renderer
export function githubDaysToDayEntries(days: GitHubDay[]): DayEntry[] {
  return days
    .filter((d) => d.count > 0)
    .map((d) => ({ date: d.date, projectId: "github", count: d.count }));
}
