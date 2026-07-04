import { DayEntry, ProjectConfig } from "./types";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export type CellClickCallback = (date: string) => void;

export function renderHeatmap(
  container: HTMLElement,
  projects: ProjectConfig[],
  entries: DayEntry[],
  onCellClick?: CellClickCallback
): HTMLElement {
  container.empty();

  const wrap = container.createEl("div", { cls: "heatmap-wrap" });

  if (projects.length === 0) {
    wrap.createEl("p", { cls: "heatmap-empty", text: "No projects yet — click \"+ New project\" to get started." });
    return wrap;
  }

  const lookup = buildLookup(entries);
  const { weeks, monthLabels } = buildGrid();

  wrap.style.setProperty("--hm-cols", String(weeks.length));

  renderMonthRow(wrap, monthLabels, weeks.length);
  renderGrid(wrap, projects, weeks, lookup, onCellClick);

  return wrap;
}

// ── Public helpers ────────────────────────────────────────────────────────────

export function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function projectTotals(entries: DayEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.projectId, (map.get(e.projectId) ?? 0) + e.count);
  return map;
}

// ── Grid math ─────────────────────────────────────────────────────────────────

interface MonthLabel { label: string; weekIndex: number; }

function buildGrid(): { weeks: Date[][]; monthLabels: MonthLabel[] } {
  const today = new Date();

  // Always end on the Saturday of the current week — fills the last column
  const endDate = new Date(today);
  endDate.setDate(today.getDate() + (6 - today.getDay()));

  const startApprox = new Date(today);
  startApprox.setMonth(startApprox.getMonth() - 8);
  const startDate = new Date(startApprox);
  startDate.setDate(startApprox.getDate() - startApprox.getDay()); // rewind to Sunday

  const cursor = new Date(startDate);
  const weeks: Date[][] = [];
  const monthLabels: MonthLabel[] = [];
  const seen = new Set<string>();

  while (cursor <= endDate) {
    const week: Date[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);

    for (const day of week) {
      const key = `${day.getFullYear()}-${day.getMonth()}`;
      if (!seen.has(key)) {
        seen.add(key);
        monthLabels.push({ label: MONTHS[day.getMonth()], weekIndex: weeks.length - 1 });
      }
    }
  }

  return { weeks, monthLabels };
}

// ── Data ──────────────────────────────────────────────────────────────────────

function buildLookup(entries: DayEntry[]): Map<string, Map<string, number>> {
  const map = new Map<string, Map<string, number>>();
  for (const e of entries) {
    if (!map.has(e.date)) map.set(e.date, new Map());
    const inner = map.get(e.date)!;
    inner.set(e.projectId, (inner.get(e.projectId) ?? 0) + e.count);
  }
  return map;
}

function intensityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count === 0) return 0;
  if (count <= 2)  return 1;
  if (count <= 5)  return 2;
  if (count <= 9)  return 3;
  return 4;
}

function cellColor(hex: string, level: 0 | 1 | 2 | 3 | 4): string {
  if (level === 0) return "var(--background-modifier-border)";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const alpha = [0, 0.28, 0.52, 0.76, 1][level];
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── DOM ───────────────────────────────────────────────────────────────────────

function renderMonthRow(container: HTMLElement, monthLabels: MonthLabel[], numCols: number) {
  const row = container.createEl("div", { cls: "heatmap-month-row" });
  for (let i = 0; i < numCols; i++) {
    const cell = row.createEl("div", { cls: "heatmap-month-cell" });
    const ml = monthLabels.find((m) => m.weekIndex === i);
    if (ml) cell.setText(ml.label);
  }
}

function renderGrid(
  container: HTMLElement,
  projects: ProjectConfig[],
  weeks: Date[][],
  lookup: Map<string, Map<string, number>>,
  onCellClick?: CellClickCallback
) {
  const todayStr = localDateStr(new Date());
  const grid = container.createEl("div", { cls: "heatmap-grid" });

  for (const week of weeks) {
    const weekEl = grid.createEl("div", { cls: "heatmap-week" });
    for (const day of week) {
      const dateStr = localDateStr(day);
      const cell = weekEl.createEl("div", { cls: "heatmap-cell" });

      if (dateStr > todayStr) {
        // Future: same gray as empty, no interaction
        cell.style.backgroundColor = "var(--background-modifier-border)";
        cell.addClass("heatmap-cell--future");
        continue;
      }

      if (dateStr === todayStr) cell.addClass("heatmap-cell--today");

      const dayMap = lookup.get(dateStr);
      if (dayMap && dayMap.size > 0) {
        let maxCount = 0, winnerId = "", totalCount = 0;
        for (const [pid, cnt] of dayMap) {
          totalCount += cnt;
          if (cnt > maxCount) { maxCount = cnt; winnerId = pid; }
        }
        const winner = projects.find((p) => p.id === winnerId);
        if (winner) {
          cell.style.backgroundColor = cellColor(winner.color, intensityLevel(totalCount));
          cell.addClass("heatmap-cell--active");
        }
      } else {
        cell.style.backgroundColor = "var(--background-modifier-border)";
      }

      // Every past cell is clickable
      if (onCellClick) {
        cell.addClass("heatmap-cell--clickable");
        cell.addEventListener("click", () => onCellClick(dateStr));
      }
    }
  }
}
