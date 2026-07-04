var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  VIEW_TYPE: () => VIEW_TYPE,
  default: () => ProjectHeatmapPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// renderer.ts
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function renderHeatmap(container, projects, entries, onCellClick) {
  container.empty();
  const wrap = container.createEl("div", { cls: "heatmap-wrap" });
  if (projects.length === 0) {
    wrap.createEl("p", { cls: "heatmap-empty", text: 'No projects yet \u2014 click "+ New project" to get started.' });
    return wrap;
  }
  const lookup = buildLookup(entries);
  const { weeks, monthLabels } = buildGrid();
  wrap.style.setProperty("--hm-cols", String(weeks.length));
  renderMonthRow(wrap, monthLabels, weeks.length);
  renderGrid(wrap, projects, weeks, lookup, onCellClick);
  return wrap;
}
function localDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function projectTotals(entries) {
  var _a;
  const map = /* @__PURE__ */ new Map();
  for (const e of entries)
    map.set(e.projectId, ((_a = map.get(e.projectId)) != null ? _a : 0) + e.count);
  return map;
}
function buildGrid() {
  const today = new Date();
  const endDate = new Date(today);
  endDate.setDate(today.getDate() + (6 - today.getDay()));
  const startApprox = new Date(today);
  startApprox.setMonth(startApprox.getMonth() - 8);
  const startDate = new Date(startApprox);
  startDate.setDate(startApprox.getDate() - startApprox.getDay());
  const cursor = new Date(startDate);
  const weeks = [];
  const monthLabels = [];
  const seen = /* @__PURE__ */ new Set();
  while (cursor <= endDate) {
    const week = [];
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
function buildLookup(entries) {
  var _a;
  const map = /* @__PURE__ */ new Map();
  for (const e of entries) {
    if (!map.has(e.date))
      map.set(e.date, /* @__PURE__ */ new Map());
    const inner = map.get(e.date);
    inner.set(e.projectId, ((_a = inner.get(e.projectId)) != null ? _a : 0) + e.count);
  }
  return map;
}
function intensityLevel(count) {
  if (count === 0)
    return 0;
  if (count <= 2)
    return 1;
  if (count <= 5)
    return 2;
  if (count <= 9)
    return 3;
  return 4;
}
function cellColor(hex, level) {
  if (level === 0)
    return "var(--background-modifier-border)";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const alpha = [0, 0.28, 0.52, 0.76, 1][level];
  return `rgba(${r},${g},${b},${alpha})`;
}
function renderMonthRow(container, monthLabels, numCols) {
  const row = container.createEl("div", { cls: "heatmap-month-row" });
  for (let i = 0; i < numCols; i++) {
    const cell = row.createEl("div", { cls: "heatmap-month-cell" });
    const ml = monthLabels.find((m) => m.weekIndex === i);
    if (ml)
      cell.setText(ml.label);
  }
}
function renderGrid(container, projects, weeks, lookup, onCellClick) {
  const todayStr = localDateStr(new Date());
  const grid = container.createEl("div", { cls: "heatmap-grid" });
  for (const week of weeks) {
    const weekEl = grid.createEl("div", { cls: "heatmap-week" });
    for (const day of week) {
      const dateStr = localDateStr(day);
      const cell = weekEl.createEl("div", { cls: "heatmap-cell" });
      if (dateStr > todayStr) {
        cell.style.backgroundColor = "var(--background-modifier-border)";
        cell.addClass("heatmap-cell--future");
        continue;
      }
      if (dateStr === todayStr)
        cell.addClass("heatmap-cell--today");
      const dayMap = lookup.get(dateStr);
      if (dayMap && dayMap.size > 0) {
        let maxCount = 0, winnerId = "", totalCount = 0;
        for (const [pid, cnt] of dayMap) {
          totalCount += cnt;
          if (cnt > maxCount) {
            maxCount = cnt;
            winnerId = pid;
          }
        }
        const winner = projects.find((p) => p.id === winnerId);
        if (winner) {
          cell.style.backgroundColor = cellColor(winner.color, intensityLevel(totalCount));
          cell.addClass("heatmap-cell--active");
        }
      } else {
        cell.style.backgroundColor = "var(--background-modifier-border)";
      }
      if (onCellClick) {
        cell.addClass("heatmap-cell--clickable");
        cell.addEventListener("click", () => onCellClick(dateStr));
      }
    }
  }
}

// logModal.ts
var import_obsidian = require("obsidian");
var LogEntryModal = class extends import_obsidian.Modal {
  constructor(app, manualProjects, date, defaultProjectId, onSubmit) {
    var _a, _b;
    super(app);
    this.description = "";
    this.count = 1;
    this.projects = manualProjects;
    this.date = date;
    this.projectId = (_b = defaultProjectId != null ? defaultProjectId : (_a = manualProjects[0]) == null ? void 0 : _a.id) != null ? _b : "";
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Log entry" });
    new import_obsidian.Setting(contentEl).setName("Project").addDropdown((d) => {
      for (const p of this.projects)
        d.addOption(p.id, p.name);
      d.setValue(this.projectId).onChange((v) => this.projectId = v);
    });
    new import_obsidian.Setting(contentEl).setName("Date").addText(
      (t) => t.setValue(this.date).onChange((v) => this.date = v)
    );
    new import_obsidian.Setting(contentEl).setName("What did you work on?").addTextArea((t) => {
      t.setPlaceholder("Brief description\u2026").onChange(
        (v) => this.description = v
      );
      t.inputEl.rows = 3;
      t.inputEl.style.width = "100%";
    });
    new import_obsidian.Setting(contentEl).setName("Count").setDesc("Sessions, pages, commits \u2014 whatever unit fits this project.").addSlider(
      (s) => s.setLimits(1, 20, 1).setValue(1).setDynamicTooltip().onChange((v) => this.count = v)
    );
    new import_obsidian.Setting(contentEl).addButton(
      (b) => b.setButtonText("Save").setCta().onClick(() => {
        if (!this.projectId)
          return;
        this.onSubmit({
          date: this.date,
          projectId: this.projectId,
          count: this.count,
          description: this.description
        });
        this.close();
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};

// fakeData.ts
function generateFakeGithubEntries() {
  const entries = [];
  const today = new Date();
  const start = new Date(today);
  start.setMonth(start.getMonth() - 6);
  const rng = seededRng(today.getFullYear() * 12 + today.getMonth());
  for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    if (rng() < 0.38) {
      entries.push({
        date: localDateStr(d),
        projectId: "github",
        count: Math.ceil(rng() * 9)
      });
    }
  }
  return entries;
}
function seededRng(seed) {
  let s = seed;
  return () => {
    s = s * 1664525 + 1013904223 & 4294967295;
    return (s >>> 0) / 4294967295;
  };
}

// github.ts
var import_obsidian2 = require("obsidian");
var QUERY = `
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
async function fetchGithubContributions(token, username, from, to) {
  var _a, _b, _c, _d;
  const resp = await (0, import_obsidian2.requestUrl)({
    url: "https://api.github.com/graphql",
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { username, from: from.toISOString(), to: to.toISOString() }
    })
  });
  if (resp.status !== 200)
    throw new Error(`GitHub API ${resp.status}`);
  const json = resp.json;
  if (json.errors)
    throw new Error((_b = (_a = json.errors[0]) == null ? void 0 : _a.message) != null ? _b : "GitHub API error");
  const collection = (_d = (_c = json.data) == null ? void 0 : _c.user) == null ? void 0 : _d.contributionsCollection;
  if (!collection)
    throw new Error("Unexpected GitHub API response shape");
  const totalByDate = /* @__PURE__ */ new Map();
  for (const week of collection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      if (day.contributionCount > 0)
        totalByDate.set(day.date, day.contributionCount);
    }
  }
  const reposByDate = /* @__PURE__ */ new Map();
  for (const rc of collection.commitContributionsByRepository) {
    const name = rc.repository.nameWithOwner;
    const isPrivate = rc.repository.isPrivate;
    for (const node of rc.contributions.nodes) {
      const date = node.occurredAt.slice(0, 10);
      if (!reposByDate.has(date))
        reposByDate.set(date, []);
      reposByDate.get(date).push({ name, isPrivate, count: node.commitCount });
    }
  }
  for (const repos of reposByDate.values()) {
    repos.sort((a, b) => b.count - a.count);
  }
  const allDates = /* @__PURE__ */ new Set([...totalByDate.keys(), ...reposByDate.keys()]);
  return [...allDates].map((date) => {
    var _a2, _b2;
    return {
      date,
      count: (_a2 = totalByDate.get(date)) != null ? _a2 : 0,
      repos: (_b2 = reposByDate.get(date)) != null ? _b2 : []
    };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

// main.ts
var VIEW_TYPE = "project-heatmap-view";
var CACHE_TTL_MS = 30 * 60 * 1e3;
var DEFAULT_SETTINGS = {
  githubToken: "",
  githubUsername: "",
  githubColor: "#40c463",
  githubLastFetched: 0,
  githubCache: [],
  projects: [],
  manualEntries: [],
  displayYear: new Date().getFullYear()
};
var ProjectHeatmapPlugin = class extends import_obsidian3.Plugin {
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
      if (!githubToken || !githubUsername)
        return;
      if (Date.now() - githubLastFetched <= CACHE_TTL_MS)
        return;
      try {
        await refreshGithubCache(this);
        this.app.workspace.getLeavesOfType(VIEW_TYPE).forEach((leaf) => {
          leaf.view.render();
        });
      } catch (e) {
      }
    };
    autoSync();
    this.registerInterval(window.setInterval(autoSync, 60 * 60 * 1e3));
  }
  async onunload() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
  }
  async activateView() {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE);
    if (existing.length > 0) {
      workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = workspace.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    workspace.revealLeaf(leaf);
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
function githubProject(color) {
  return { id: "github", name: "GitHub", color, source: "github-repo" };
}
async function refreshGithubCache(plugin) {
  const { githubToken, githubUsername } = plugin.settings;
  const today = new Date();
  const from = new Date(today);
  from.setMonth(from.getMonth() - 9);
  const days = await fetchGithubContributions(githubToken, githubUsername, from, today);
  plugin.settings.githubCache = days.map((d) => ({
    date: d.date,
    count: d.count,
    repos: d.repos
  }));
  plugin.settings.githubLastFetched = Date.now();
  await plugin.saveSettings();
}
function getGithubEntries(plugin) {
  return plugin.settings.githubCache.filter((d) => d.count > 0).map((d) => ({ date: d.date, projectId: "github", count: d.count }));
}
function renderHeatmapInto(container, plugin) {
  var _a;
  container.empty();
  const { projects, manualEntries, githubToken, githubUsername, githubColor, githubLastFetched } = plugin.settings;
  const allProjects = [githubProject(githubColor), ...projects];
  const hasCredentials = githubToken && githubUsername;
  let githubEntries;
  if (hasCredentials) {
    githubEntries = getGithubEntries(plugin);
    const stale = Date.now() - githubLastFetched > CACHE_TTL_MS;
    if (stale) {
      refreshGithubCache(plugin).then(() => renderHeatmapInto(container, plugin)).catch((err) => new import_obsidian3.Notice(`GitHub sync failed: ${err.message}`));
    }
  } else {
    githubEntries = generateFakeGithubEntries();
  }
  const userEntries = manualEntries.map((e) => ({
    date: e.date,
    projectId: e.projectId,
    count: e.count
  }));
  const allEntries = [...githubEntries, ...userEntries];
  const openLogModal = (date) => {
    if (projects.length === 0) {
      new import_obsidian3.Notice('Create a project first \u2014 click "+ New project".');
      return;
    }
    new LogEntryModal(
      plugin.app,
      projects,
      date,
      null,
      async (entry) => {
        plugin.settings.manualEntries.push(entry);
        await plugin.saveSettings();
        renderHeatmapInto(container, plugin);
      }
    ).open();
  };
  const onCellClick = (date) => {
    var _a2, _b, _c;
    const dayEntries = /* @__PURE__ */ new Map();
    for (const e of allEntries) {
      if (e.date === date)
        dayEntries.set(e.projectId, ((_a2 = dayEntries.get(e.projectId)) != null ? _a2 : 0) + e.count);
    }
    const dayManualEntries = plugin.settings.manualEntries.filter((e) => e.date === date);
    const githubRepos = (_c = (_b = plugin.settings.githubCache.find((d) => d.date === date)) == null ? void 0 : _b.repos) != null ? _c : [];
    const hasSynced = plugin.settings.githubLastFetched > 0;
    new DayDetailModal(
      plugin.app,
      date,
      allProjects,
      dayEntries,
      dayManualEntries,
      githubRepos,
      hasSynced,
      () => openLogModal(date)
    ).open();
  };
  const wrap = renderHeatmap(container, allProjects, allEntries, onCellClick);
  const footer = wrap.createEl("div", { cls: "heatmap-footer" });
  const legend = footer.createEl("div", { cls: "heatmap-legend" });
  const totals = projectTotals(allEntries);
  for (const p of allProjects) {
    const total = (_a = totals.get(p.id)) != null ? _a : 0;
    const chip = legend.createEl("span", { cls: "heatmap-chip" });
    const dot = chip.createEl("span", { cls: "heatmap-chip-dot" });
    dot.style.backgroundColor = p.color;
    chip.createEl("span", { text: total > 0 ? `${p.name} (${total})` : p.name });
  }
  const btnGroup = footer.createEl("div", { cls: "heatmap-btn-group" });
  if (hasCredentials) {
    const syncBtn = btnGroup.createEl("button", { cls: "heatmap-btn", text: "\u21BB" });
    syncBtn.setAttribute("title", "Refresh GitHub data");
    syncBtn.addEventListener("click", async () => {
      syncBtn.textContent = "\u2026";
      syncBtn.setAttribute("disabled", "true");
      try {
        await refreshGithubCache(plugin);
        renderHeatmapInto(container, plugin);
      } catch (err) {
        new import_obsidian3.Notice(`GitHub sync failed: ${err.message}`);
        syncBtn.textContent = "\u21BB";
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
  const gearBtn = btnGroup.createEl("button", { cls: "heatmap-btn heatmap-btn-icon", text: "\u2699" });
  gearBtn.setAttribute("title", "Manage projects & log entries");
  gearBtn.addEventListener("click", () => {
    plugin.app.setting.open();
    plugin.app.setting.openTabById("project-heatmap");
  });
}
var HeatmapView = class extends import_obsidian3.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "Project Heatmap";
  }
  getIcon() {
    return "bar-chart-horizontal";
  }
  async onOpen() {
    this.render();
  }
  async onClose() {
  }
  render() {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("project-heatmap-container");
    renderHeatmapInto(container, this.plugin);
  }
};
var NewProjectModal = class extends import_obsidian3.Modal {
  constructor(app, onSubmit) {
    super(app);
    this.name = "";
    this.color = "#e05252";
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "New project" });
    new import_obsidian3.Setting(contentEl).setName("Name").addText((t) => t.setPlaceholder("e.g. Reading, Gym, Writing\u2026").onChange((v) => this.name = v));
    new import_obsidian3.Setting(contentEl).setName("Color").addColorPicker((cp) => cp.setValue(this.color).onChange((v) => this.color = v));
    new import_obsidian3.Setting(contentEl).addButton(
      (b) => b.setButtonText("Create").setCta().onClick(() => {
        const name = this.name.trim();
        if (!name)
          return;
        this.onSubmit({ id: `project-${Date.now()}`, name, color: this.color, source: "manual" });
        this.close();
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};
var DayDetailModal = class extends import_obsidian3.Modal {
  constructor(app, date, allProjects, dayEntries, dayManualEntries, githubRepos, hasSynced, onAddEntry) {
    super(app);
    this.date = date;
    this.allProjects = allProjects;
    this.dayEntries = dayEntries;
    this.dayManualEntries = dayManualEntries;
    this.githubRepos = githubRepos;
    this.hasSynced = hasSynced;
    this.onAddEntry = onAddEntry;
  }
  onOpen() {
    var _a;
    const { contentEl } = this;
    const d = new Date(this.date + "T12:00:00");
    contentEl.createEl("h2", {
      text: d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    });
    let hasActivity = false;
    for (const project of this.allProjects) {
      const count = (_a = this.dayEntries.get(project.id)) != null ? _a : 0;
      if (count === 0)
        continue;
      hasActivity = true;
      const section = contentEl.createEl("div", { cls: "day-detail-section" });
      const header = section.createEl("div", { cls: "day-detail-project-row" });
      const dot = header.createEl("span", { cls: "day-detail-dot" });
      dot.style.backgroundColor = project.color;
      if (project.source === "github-repo") {
        header.createEl("span", { text: `GitHub \u2014 ${count} contribution${count !== 1 ? "s" : ""}` });
        if (this.githubRepos.length > 0) {
          for (const repo of this.githubRepos) {
            const row = section.createEl("div", { cls: "day-detail-repo" });
            row.createEl("span", {
              cls: "day-detail-repo-privacy",
              text: repo.isPrivate ? "\u{1F512}" : "\u25FB"
            });
            row.createEl("span", { cls: "day-detail-repo-name", text: repo.name });
            row.createEl("span", {
              cls: "day-detail-repo-count",
              text: `${repo.count} commit${repo.count !== 1 ? "s" : ""}`
            });
          }
        } else if (count > 0) {
          section.createEl("div", {
            cls: "day-detail-desc",
            text: this.hasSynced ? "Non-commit activity (PR reviews, issue comments, etc.)" : "Repo breakdown not available \u2014 click \u21BB to sync."
          });
        }
      } else {
        header.createEl("span", {
          text: `${project.name} \u2014 ${count} ${count !== 1 ? "entries" : "entry"}`
        });
        for (const e of this.dayManualEntries.filter((e2) => e2.projectId === project.id)) {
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
    footer.createEl("button", { cls: "heatmap-btn heatmap-btn-primary", text: "Add entry" }).addEventListener("click", () => {
      this.close();
      this.onAddEntry();
    });
    footer.createEl("button", { cls: "heatmap-btn", text: "Close" }).addEventListener("click", () => this.close());
  }
  onClose() {
    this.contentEl.empty();
  }
};
var HeatmapSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    var _a;
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Project Heatmap" });
    containerEl.createEl("h3", { text: "GitHub" });
    new import_obsidian3.Setting(containerEl).setName("Personal access token").setDesc("Classic PAT with read:user scope \u2014 github.com/settings/tokens. Stored in plaintext in data.json.").addText((t) => t.setPlaceholder("ghp_\u2026").setValue(this.plugin.settings.githubToken).onChange(async (v) => {
      this.plugin.settings.githubToken = v.trim();
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("GitHub username").addText((t) => t.setPlaceholder("octocat").setValue(this.plugin.settings.githubUsername).onChange(async (v) => {
      this.plugin.settings.githubUsername = v.trim();
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("GitHub color").setDesc("Color used for GitHub commits in the heatmap.").addColorPicker((cp) => cp.setValue(this.plugin.settings.githubColor).onChange(async (v) => {
      this.plugin.settings.githubColor = v;
      await this.plugin.saveSettings();
    }));
    if (this.plugin.settings.githubToken && this.plugin.settings.githubUsername) {
      const lastFetched = this.plugin.settings.githubLastFetched;
      new import_obsidian3.Setting(containerEl).setName("Sync now").setDesc(lastFetched ? `Last synced: ${new Date(lastFetched).toLocaleString()}` : "Not yet synced.").addButton((b) => b.setButtonText("Sync").onClick(async () => {
        b.setButtonText("Syncing\u2026").setDisabled(true);
        try {
          await refreshGithubCache(this.plugin);
          new import_obsidian3.Notice("GitHub data synced.");
        } catch (err) {
          new import_obsidian3.Notice(`Sync failed: ${err.message}`);
        }
        this.display();
      }));
    }
    containerEl.createEl("h3", { text: "Manual projects" });
    for (const p of this.plugin.settings.projects) {
      new import_obsidian3.Setting(containerEl).setName(p.name).addText((t) => t.setValue(p.name).onChange(async (v) => {
        p.name = v || "Unnamed";
        await this.plugin.saveSettings();
      })).addColorPicker((cp) => cp.setValue(p.color).onChange(async (v) => {
        p.color = v;
        await this.plugin.saveSettings();
      })).addButton((b) => b.setIcon("trash").setTooltip("Delete").onClick(async () => {
        this.plugin.settings.projects = this.plugin.settings.projects.filter((x) => x.id !== p.id);
        await this.plugin.saveSettings();
        this.display();
      }));
    }
    new import_obsidian3.Setting(containerEl).addButton(
      (b) => b.setButtonText("+ Add project").setCta().onClick(async () => {
        this.plugin.settings.projects.push({ id: `project-${Date.now()}`, name: "New Project", color: "#e05252", source: "manual" });
        await this.plugin.saveSettings();
        this.display();
      })
    );
    containerEl.createEl("h3", { text: "Log entries" });
    const entries = [...this.plugin.settings.manualEntries].sort((a, b) => b.date.localeCompare(a.date));
    if (entries.length === 0) {
      containerEl.createEl("p", { cls: "setting-item-description", text: "No entries yet." });
    } else {
      for (const entry of entries) {
        const project = this.plugin.settings.projects.find((p) => p.id === entry.projectId);
        new import_obsidian3.Setting(containerEl).setName(`${entry.date}  \xB7  ${(_a = project == null ? void 0 : project.name) != null ? _a : entry.projectId}  \xB7  ${entry.count}`).setDesc(entry.description || "").addButton((b) => b.setIcon("trash").setTooltip("Delete").onClick(async () => {
          this.plugin.settings.manualEntries = this.plugin.settings.manualEntries.filter(
            (e) => !(e.date === entry.date && e.projectId === entry.projectId && e.description === entry.description)
          );
          await this.plugin.saveSettings();
          this.display();
        }));
      }
    }
  }
};
