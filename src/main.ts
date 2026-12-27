import { Plugin, WorkspaceLeaf } from "obsidian";
import { DEFAULT_SETTINGS } from "./board";
import type { SkillShelfSettings } from "./board";
import { SkillShelfView, VIEW_TYPE_SKILL_SHELF } from "./view";

export default class SkillShelfPlugin extends Plugin {
  settings: SkillShelfSettings = { ...DEFAULT_SETTINGS };

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_SKILL_SHELF, (leaf: WorkspaceLeaf) => new SkillShelfView(leaf, this));

    this.addRibbonIcon("library", "Open Skill Shelf", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "open-skill-shelf",
      name: "Open Skill Shelf",
      callback: () => {
        void this.activateView();
      }
    });
  }

  async activateView(): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_SKILL_SHELF);
    const existing = leaves.length > 0 ? leaves[0] : null;
    const leaf = existing ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;

    if (!existing) {
      await leaf.setViewState({ type: VIEW_TYPE_SKILL_SHELF, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
  }

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<SkillShelfSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data ?? {});
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
