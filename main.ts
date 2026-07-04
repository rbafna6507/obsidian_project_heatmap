import {
  App,
  ItemView,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  WorkspaceLeaf,
} from "obsidian";

import { DayEntry, HeatmapSettings, ManualEntry, ProjectConfig } from "./types";
import { renderHeatmap, localDateStr, projectTotals, CellClickCallback } from "./renderer";
import { LogEntryModal } from "./logModal";
import { generateFakeGithubEntries } from "./fakeData";
import { fetchGithubContributions, githubDaysToDayEntries } from "./github";
import { GitHubRepoContrib } from "./types";

export const VIEW_TYPE = "project-heatmap-view";

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const DEFAULT_SETTINGS: HeatmapSettings = {
  githubToken: "",
  githubUsername: "",
  githubColor: "#40c463",
  githubLastFetched: 0,
  githubCache: [],
  projects: [],
  manualEntries: [],
  displayYear: new Date().getFullYear(),
};

export default class ProjectHeatmapPlugin extends Plugin {
  settings: HeatmapSettings;

  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE, (leaf) => new HeatmapView(leaf, this));

    this.registerMarkdownCodeBlockProcessor("project-heatmap", (_, el) => {
      el.addClass("project-heatmap-container");
      renderHeatmapInto(el, this);
    });

    this.addRibbonIcon("bar-chart-horizontal", "Project Heatmap", () => this.activateView());
    this.addCommand({ id: "open-project-heatmap", name: "Open Project Heatmap", callback: () => this.activateView() });
    this.addSettingTab(new HeatmapSettingTab(this.app, this));

    const autoSync = async () => {
      const { githubToken, githubUsername, githubLastFetched } = this.settings;
      if (!githubToken || !githubUsername) return;
      if (Date.now() - githubLastFetched <= CACHE_TTL_MS) return;
      try {
        await refreshGithubCache(this);
        this.app.workspace.getLeavesOfType(VIEW_TYPE).forEach((leaf) => {
          (leaf.view as HeatmapView).render();
        });
      } catch {
        // silent background failure
      }
    };
    autoSync();
    this.registerInterval(window.setInterval(autoSync, 60 * 60 * 1000));
  }

  async onunload() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
  }

  async activateView() {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE);
    if (existing.length > 0) { workspace.revealLeaf(existing[0]); return; }
    const leaf = workspace.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    workspace.revealLeaf(leaf);
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() { await this.saveData(this.settings); }
}

// ── GitHub data ───────────────────────────────────────────────────────────────

function githubProject(color: string): ProjectConfig {
  return { id: "github", name: "GitHub", color, source: "github-repo" };
}

async function refreshGithubCache(plugin: ProjectHeatmapPlugin): Promise<void> {
  const { githubToken, githubUsername } = plugin.settings;
  const today = new Date();
  const from = new Date(today);
  from.setMonth(from.getMonth() - 9); // fetch slightly more than we display

  const days = await fetchGithubContributions(githubToken, githubUsername, from, today);
  plugin.settings.githubCache = days.map((d) => ({
    date: d.date,
    count: d.count,
    repos: d.repos,
  }));
  plugin.settings.githubLastFetched = Date.now();
  await plugin.saveSettings();
}

function getGithubEntries(plugin: ProjectHeatmapPlugin): DayEntry[] {
  return plugin.settings.githubCache
    .filter((d) => d.count > 0)
    .map((d) => ({ date: d.date, projectId: "github", count: d.count }));
}

// ── Shared render logic ───────────────────────────────────────────────────────

function renderHeatmapInto(container: HTMLElement, plugin: ProjectHeatmapPlugin) {
  container.empty();

  const { projects, manualEntries, githubToken, githubUsername, githubColor, githubLastFetched } = plugin.settings;
  const allProjects: ProjectConfig[] = [githubProject(githubColor), ...projects];

  const hasCredentials = githubToken && githubUsername;

  // GitHub entries: real cache if available, fake data if no token configured
  let githubEntries: DayEntry[];
  if (hasCredentials) {
    githubEntries = getGithubEntries(plugin);
    // Refresh in background if cache is stale
    const stale = Date.now() - githubLastFetched > CACHE_TTL_MS;
    if (stale) {
      refreshGithubCache(plugin)
        .then(() => renderHeatmapInto(container, plugin))
        .catch((err) => new Notice(`GitHub sync failed: ${err.message}`));
    }
  } else {
    githubEntries = generateFakeGithubEntries();
  }

  const userEntries: DayEntry[] = manualEntries.map((e) => ({
    date: e.date, projectId: e.projectId, count: e.count,
  }));
  const allEntries = [...githubEntries, ...userEntries];

  const openLogModal = (date: string) => {
    if (projects.length === 0) {
      new Notice("Create a project first — click \"+ New project\".");
      return;
    }
    new LogEntryModal(
      plugin.app, projects, date, null,
      async (entry: ManualEntry) => {
        plugin.settings.manualEntries.push(entry);
        await plugin.saveSettings();
        renderHeatmapInto(container, plugin);
      }
    ).open();
  };

  const onCellClick: CellClickCallback = (date: string) => {
    const dayEntries = new Map<string, number>();
    for (const e of allEntries) {
      if (e.date === date) dayEntries.set(e.projectId, (dayEntries.get(e.projectId) ?? 0) + e.count);
    }
    const dayManualEntries = plugin.settings.manualEntries.filter((e) => e.date === date);
    const githubRepos = plugin.settings.githubCache.find((d) => d.date === date)?.repos ?? [];

    const hasSynced = plugin.settings.githubLastFetched > 0;
    new DayDetailModal(
      plugin.app, date, allProjects, dayEntries, dayManualEntries, githubRepos, hasSynced,
      () => openLogModal(date)
    ).open();
  };

  const wrap = renderHeatmap(container, allProjects, allEntries, onCellClick);

  // ── Footer ────────────────────────────────────────────────────────────────
  const footer = wrap.createEl("div", { cls: "heatmap-footer" });

  const legend = footer.createEl("div", { cls: "heatmap-legend" });
  const totals = projectTotals(allEntries);
  for (const p of allProjects) {
    const total = totals.get(p.id) ?? 0;
    const chip = legend.createEl("span", { cls: "heatmap-chip" });
    const dot = chip.createEl("span", { cls: "heatmap-chip-dot" });
    dot.style.backgroundColor = p.color;
    chip.createEl("span", { text: total > 0 ? `${p.name} (${total})` : p.name });
  }

  const btnGroup = footer.createEl("div", { cls: "heatmap-btn-group" });

  if (hasCredentials) {
    const syncBtn = btnGroup.createEl("button", { cls: "heatmap-btn", text: "↻" });
    syncBtn.setAttribute("title", "Refresh GitHub data");
    syncBtn.addEventListener("click", async () => {
      syncBtn.textContent = "…";
      syncBtn.setAttribute("disabled", "true");
      try {
        await refreshGithubCache(plugin);
        renderHeatmapInto(container, plugin);
      } catch (err) {
        new Notice(`GitHub sync failed: ${(err as Error).message}`);
        syncBtn.textContent = "↻";
        syncBtn.removeAttribute("disabled");
      }
    });
  }

  const logBtn = btnGroup.createEl("button", { cls: "heatmap-btn heatmap-btn-primary", text: "Log entry" });
  logBtn.addEventListener("click", () => openLogModal(localDateStr(new Date())));

  const newBtn = btnGroup.createEl("button", { cls: "heatmap-btn", text: "+ New project" });
  newBtn.addEventListener("click", () => {
    new NewProjectModal(plugin.app, async (project) => {
      plugin.settings.projects.push(project);
      await plugin.saveSettings();
      renderHeatmapInto(container, plugin);
    }).open();
  });

  const gearBtn = btnGroup.createEl("button", { cls: "heatmap-btn heatmap-btn-icon", text: "⚙" });
  gearBtn.setAttribute("title", "Manage projects & log entries");
  gearBtn.addEventListener("click", () => {
    (plugin.app as any).setting.open();
    (plugin.app as any).setting.openTabById("project-heatmap");
  });
}

// ── Panel view ────────────────────────────────────────────────────────────────

class HeatmapView extends ItemView {
  plugin: ProjectHeatmapPlugin;
  constructor(leaf: WorkspaceLeaf, plugin: ProjectHeatmapPlugin) { super(leaf); this.plugin = plugin; }
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return "Project Heatmap"; }
  getIcon() { return "bar-chart-horizontal"; }
  async onOpen() { this.render(); }
  async onClose() {}
  render() {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("project-heatmap-container");
    renderHeatmapInto(container, this.plugin);
  }
}

// ── New project modal ─────────────────────────────────────────────────────────

class NewProjectModal extends Modal {
  private name = "";
  private color = "#e05252";
  private onSubmit: (p: ProjectConfig) => void;

  constructor(app: App, onSubmit: (p: ProjectConfig) => void) {
    super(app);
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "New project" });
    new Setting(contentEl).setName("Name")
      .addText((t) => t.setPlaceholder("e.g. Reading, Gym, Writing…").onChange((v) => (this.name = v)));
    new Setting(contentEl).setName("Color")
      .addColorPicker((cp) => cp.setValue(this.color).onChange((v) => (this.color = v)));
    new Setting(contentEl).addButton((b) =>
      b.setButtonText("Create").setCta().onClick(() => {
        const name = this.name.trim();
        if (!name) return;
        this.onSubmit({ id: `project-${Date.now()}`, name, color: this.color, source: "manual" });
        this.close();
      })
    );
  }

  onClose() { this.contentEl.empty(); }
}

// ── Day detail modal ──────────────────────────────────────────────────────────

class DayDetailModal extends Modal {
  constructor(
    app: App,
    private date: string,
    private allProjects: ProjectConfig[],
    private dayEntries: Map<string, number>,
    private dayManualEntries: ManualEntry[],
    private githubRepos: GitHubRepoContrib[],
    private hasSynced: boolean,
    private onAddEntry: () => void
  ) { super(app); }

  onOpen() {
    const { contentEl } = this;

    const d = new Date(this.date + "T12:00:00");
    contentEl.createEl("h2", {
      text: d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
    });

    let hasActivity = false;

    for (const project of this.allProjects) {
      const count = this.dayEntries.get(project.id) ?? 0;
      if (count === 0) continue;
      hasActivity = true;

      const section = contentEl.createEl("div", { cls: "day-detail-section" });
      const header = section.createEl("div", { cls: "day-detail-project-row" });
      const dot = header.createEl("span", { cls: "day-detail-dot" });
      dot.style.backgroundColor = project.color;

      if (project.source === "github-repo") {
        header.createEl("span", { text: `GitHub — ${count} contribution${count !== 1 ? "s" : ""}` });

        if (this.githubRepos.length > 0) {
          for (const repo of this.githubRepos) {
            const row = section.createEl("div", { cls: "day-detail-repo" });
            row.createEl("span", {
              cls: "day-detail-repo-privacy",
              text: repo.isPrivate ? "🔒" : "◻",
            });
            row.createEl("span", { cls: "day-detail-repo-name", text: repo.name });
            row.createEl("span", {
              cls: "day-detail-repo-count",
              text: `${repo.count} commit${repo.count !== 1 ? "s" : ""}`,
            });
          }
        } else if (count > 0) {
          section.createEl("div", {
            cls: "day-detail-desc",
            text: this.hasSynced
              ? "Non-commit activity (PR reviews, issue comments, etc.)"
              : "Repo breakdown not available — click ↻ to sync.",
          });
        }
      } else {
        header.createEl("span", {
          text: `${project.name} — ${count} ${count !== 1 ? "entries" : "entry"}`,
        });
        for (const e of this.dayManualEntries.filter((e) => e.projectId === project.id)) {
          if (e.description) {
            section.createEl("div", { cls: "day-detail-desc", text: `"${e.description}"` });
          }
        }
      }
    }

    if (!hasActivity) {
      contentEl.createEl("p", { cls: "day-detail-empty", text: "No activity recorded for this day." });
    }

    const footer = contentEl.createEl("div", { cls: "day-detail-footer" });
    footer.createEl("button", { cls: "heatmap-btn heatmap-btn-primary", text: "Add entry" })
      .addEventListener("click", () => { this.close(); this.onAddEntry(); });
    footer.createEl("button", { cls: "heatmap-btn", text: "Close" })
      .addEventListener("click", () => this.close());
  }

  onClose() { this.contentEl.empty(); }
}

// ── Settings tab ──────────────────────────────────────────────────────────────

class HeatmapSettingTab extends PluginSettingTab {
  plugin: ProjectHeatmapPlugin;
  constructor(app: App, plugin: ProjectHeatmapPlugin) { super(app, plugin); this.plugin = plugin; }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Project Heatmap" });

    // ── GitHub ──────────────────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "GitHub" });

    new Setting(containerEl).setName("Personal access token")
      .setDesc("Classic PAT with read:user scope — github.com/settings/tokens. Stored in plaintext in data.json.")
      .addText((t) => t.setPlaceholder("ghp_…").setValue(this.plugin.settings.githubToken)
        .onChange(async (v) => { this.plugin.settings.githubToken = v.trim(); await this.plugin.saveSettings(); }));

    new Setting(containerEl).setName("GitHub username")
      .addText((t) => t.setPlaceholder("octocat").setValue(this.plugin.settings.githubUsername)
        .onChange(async (v) => { this.plugin.settings.githubUsername = v.trim(); await this.plugin.saveSettings(); }));

    new Setting(containerEl).setName("GitHub color")
      .setDesc("Color used for GitHub commits in the heatmap.")
      .addColorPicker((cp) => cp.setValue(this.plugin.settings.githubColor)
        .onChange(async (v) => { this.plugin.settings.githubColor = v; await this.plugin.saveSettings(); }));

    if (this.plugin.settings.githubToken && this.plugin.settings.githubUsername) {
      const lastFetched = this.plugin.settings.githubLastFetched;
      new Setting(containerEl).setName("Sync now")
        .setDesc(lastFetched ? `Last synced: ${new Date(lastFetched).toLocaleString()}` : "Not yet synced.")
        .addButton((b) => b.setButtonText("Sync").onClick(async () => {
          b.setButtonText("Syncing…").setDisabled(true);
          try {
            await refreshGithubCache(this.plugin);
            new Notice("GitHub data synced.");
          } catch (err) {
            new Notice(`Sync failed: ${(err as Error).message}`);
          }
          this.display();
        }));
    }

    // ── Manual projects ──────────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "Manual projects" });
    for (const p of this.plugin.settings.projects) {
      new Setting(containerEl).setName(p.name)
        .addText((t) => t.setValue(p.name)
          .onChange(async (v) => { p.name = v || "Unnamed"; await this.plugin.saveSettings(); }))
        .addColorPicker((cp) => cp.setValue(p.color)
          .onChange(async (v) => { p.color = v; await this.plugin.saveSettings(); }))
        .addButton((b) => b.setIcon("trash").setTooltip("Delete").onClick(async () => {
          this.plugin.settings.projects = this.plugin.settings.projects.filter((x) => x.id !== p.id);
          await this.plugin.saveSettings();
          this.display();
        }));
    }
    new Setting(containerEl).addButton((b) =>
      b.setButtonText("+ Add project").setCta().onClick(async () => {
        this.plugin.settings.projects.push({ id: `project-${Date.now()}`, name: "New Project", color: "#e05252", source: "manual" });
        await this.plugin.saveSettings();
        this.display();
      })
    );

    // ── Log entries ──────────────────────────────────────────────────────────
    containerEl.createEl("h3", { text: "Log entries" });
    const entries = [...this.plugin.settings.manualEntries].sort((a, b) => b.date.localeCompare(a.date));
    if (entries.length === 0) {
      containerEl.createEl("p", { cls: "setting-item-description", text: "No entries yet." });
    } else {
      for (const entry of entries) {
        const project = this.plugin.settings.projects.find((p) => p.id === entry.projectId);
        new Setting(containerEl)
          .setName(`${entry.date}  ·  ${project?.name ?? entry.projectId}  ·  ${entry.count}`)
          .setDesc(entry.description || "")
          .addButton((b) => b.setIcon("trash").setTooltip("Delete").onClick(async () => {
            this.plugin.settings.manualEntries = this.plugin.settings.manualEntries.filter(
              (e) => !(e.date === entry.date && e.projectId === entry.projectId && e.description === entry.description)
            );
            await this.plugin.saveSettings();
            this.display();
          }));
      }
    }
  }
}
