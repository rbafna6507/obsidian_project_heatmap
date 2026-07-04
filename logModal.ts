import { App, Modal, Setting } from "obsidian";
import { ManualEntry, ProjectConfig } from "./types";

export class LogEntryModal extends Modal {
  private projects: ProjectConfig[];
  private date: string;
  private projectId: string;
  private description = "";
  private count = 1;
  private onSubmit: (entry: ManualEntry) => void;

  constructor(
    app: App,
    manualProjects: ProjectConfig[],
    date: string,
    defaultProjectId: string | null,
    onSubmit: (entry: ManualEntry) => void
  ) {
    super(app);
    this.projects = manualProjects;
    this.date = date;
    this.projectId = defaultProjectId ?? manualProjects[0]?.id ?? "";
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Log entry" });

    new Setting(contentEl)
      .setName("Project")
      .addDropdown((d) => {
        for (const p of this.projects) d.addOption(p.id, p.name);
        d.setValue(this.projectId).onChange((v) => (this.projectId = v));
      });

    new Setting(contentEl)
      .setName("Date")
      .addText((t) =>
        t.setValue(this.date).onChange((v) => (this.date = v))
      );

    new Setting(contentEl)
      .setName("What did you work on?")
      .addTextArea((t) => {
        t.setPlaceholder("Brief description…").onChange(
          (v) => (this.description = v)
        );
        t.inputEl.rows = 3;
        t.inputEl.style.width = "100%";
      });

    new Setting(contentEl)
      .setName("Count")
      .setDesc("Sessions, pages, commits — whatever unit fits this project.")
      .addSlider((s) =>
        s
          .setLimits(1, 20, 1)
          .setValue(1)
          .setDynamicTooltip()
          .onChange((v) => (this.count = v))
      );

    new Setting(contentEl).addButton((b) =>
      b
        .setButtonText("Save")
        .setCta()
        .onClick(() => {
          if (!this.projectId) return;
          this.onSubmit({
            date: this.date,
            projectId: this.projectId,
            count: this.count,
            description: this.description,
          });
          this.close();
        })
    );
  }

  onClose() {
    this.contentEl.empty();
  }
}
