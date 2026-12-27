import { ItemView, TFile, WorkspaceLeaf } from "obsidian";
import type SkillShelfPlugin from "./main";
import {
  addSkillToAgent,
  displaySkillName,
  loadBoard,
  removeSkillFromAgent,
  skillKey,
  skillWarning
} from "./board";
import type { AgentCardData, BoardData, SkillCardData } from "./board";

export const VIEW_TYPE_SKILL_SHELF = "skill-shelf-view";

/** Drag payload types. Same-window drags only, so plain custom names are fine. */
const SKILL_PATH = "application/x-skill-shelf-path";
const FROM_AGENT = "application/x-skill-shelf-from";

export class SkillShelfView extends ItemView {
  private readonly plugin: SkillShelfPlugin;
  private board: BoardData | null = null;
  private renderGeneration = 0;
  private renderTimer: number | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: SkillShelfPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_SKILL_SHELF;
  }

  getDisplayText(): string {
    return "Skill Shelf";
  }

  getIcon(): string {
    return "library";
  }

  async onOpen(): Promise<void> {
    this.registerEvent(this.app.metadataCache.on("changed", () => this.scheduleRender()));
    this.registerEvent(this.app.vault.on("create", () => this.scheduleRender()));
    this.registerEvent(this.app.vault.on("delete", () => this.scheduleRender()));
    this.registerEvent(this.app.vault.on("rename", () => this.scheduleRender()));
    await this.render();
  }

  async onClose(): Promise<void> {
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
      this.renderTimer = null;
    }
  }

  private scheduleRender(): void {
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
    }
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      void this.render();
    }, 150);
  }

  private async render(): Promise<void> {
    const generation = ++this.renderGeneration;
    const board = await loadBoard(this.app, this.plugin.settings);
    if (generation !== this.renderGeneration) return;
    this.board = board;

    const root = this.containerEl.children[1] as HTMLElement;
    root.empty();
    root.addClass("skill-shelf");
    root.setAttribute("aria-label", "Skill Shelf board");

    root.createEl("p", {
      cls: "skill-shelf-lead",
      text: "Drag a skill card onto an agent card to add it. Drag a skill chip to another agent to move it, or to the bin to remove it."
    });

    root.createEl("div", {
      cls: "skill-shelf-section",
      text: `Agents (${board.agents.length})`
    });
    const agentGrid = root.createDiv({ cls: "skill-shelf-agents" });
    if (board.agents.length === 0) {
      agentGrid.createDiv({
        cls: "skill-shelf-empty",
        text: `No agent notes in "${this.plugin.settings.agentsFolder}/". Add one markdown note per agent.`
      });
    } else {
      for (const agent of board.agents) {
        agentGrid.appendChild(this.renderAgent(agent));
      }
    }

    root.createEl("div", {
      cls: "skill-shelf-section",
      text: `Skills (${board.skills.length})`
    });
    const skillGrid = root.createDiv({ cls: "skill-shelf-skills" });
    if (board.skills.length === 0) {
      skillGrid.createDiv({
        cls: "skill-shelf-empty",
        text: `No SKILL.md files in "${this.plugin.settings.skillsFolder}/". Each skill lives in its own folder as SKILL.md.`
      });
    } else {
      for (const skill of board.skills) {
        skillGrid.appendChild(this.renderSkill(skill));
      }
    }

    root.appendChild(this.renderBin());
  }

  private renderAgent(agent: AgentCardData): HTMLElement {
    const card = createDiv({ cls: "skill-shelf-card skill-shelf-agent" });
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Agent ${agent.file.basename}`);

    const head = card.createDiv({ cls: "skill-shelf-card-head" });
    const name = head.createDiv({ cls: "skill-shelf-card-name", text: agent.file.basename });
    name.setAttribute("title", agent.file.path);

    const max = this.plugin.settings.maxSkillsPerAgent;
    const dot = head.createDiv({ cls: "skill-shelf-dot" });
    if (agent.skills.length > max) {
      const reason = `${agent.skills.length} skills. This board warns above ${max}. Fewer skills per agent keeps it focused.`;
      dot.addClass("is-warning");
      dot.setAttribute("title", reason);
      dot.setAttribute("aria-label", reason);
    } else {
      dot.addClass("is-ok");
      dot.setAttribute("aria-label", `${agent.skills.length} skills, within the limit of ${max}`);
    }

    card.createDiv({
      cls: "skill-shelf-meta",
      text: agent.skills.length === 1 ? "1 skill" : `${agent.skills.length} skills`
    });

    const chips = card.createDiv({ cls: "skill-shelf-chips" });
    if (agent.skills.length === 0) {
      chips.createDiv({ cls: "skill-shelf-chips-empty", text: "No skills yet. Drop one here." });
    } else {
      for (const entry of agent.skills) {
        chips.appendChild(this.renderChip(agent, entry));
      }
    }

    card.addEventListener("dragover", (ev: DragEvent) => {
      if (!hasType(ev, SKILL_PATH)) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
      card.addClass("is-drop-target");
    });
    card.addEventListener("dragleave", (ev: DragEvent) => {
      const next = ev.relatedTarget;
      if (next instanceof Node && card.contains(next)) return;
      card.removeClass("is-drop-target");
    });
    card.addEventListener("drop", (ev: DragEvent) => {
      ev.preventDefault();
      card.removeClass("is-drop-target");
      void this.dropOnAgent(ev, agent);
    });

    card.addEventListener("click", () => this.openFile(agent.file));
    card.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        this.openFile(agent.file);
      }
    });

    return card;
  }

  private renderChip(agent: AgentCardData, entry: string): HTMLElement {
    const label = displaySkillName(entry);
    const chip = createDiv({ cls: "skill-shelf-chip", text: label });
    chip.draggable = true;
    chip.setAttribute("title", `Drag "${label}" to another agent or to the bin`);

    const skill = this.findSkillByName(entry);
    chip.addEventListener("dragstart", (ev: DragEvent) => {
      ev.stopPropagation();
      if (!ev.dataTransfer) return;
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData(SKILL_PATH, skill ? skill.file.path : "");
      ev.dataTransfer.setData(FROM_AGENT, agent.file.path);
      ev.dataTransfer.setData("text/plain", label);
      chip.addClass("is-dragging");
    });
    chip.addEventListener("dragend", () => chip.removeClass("is-dragging"));
    chip.addEventListener("click", (ev: MouseEvent) => {
      ev.stopPropagation();
      if (skill) this.openFile(skill.file);
    });

    return chip;
  }

  private renderSkill(skill: SkillCardData): HTMLElement {
    const card = createDiv({ cls: "skill-shelf-card skill-shelf-skill" });
    card.draggable = true;
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Skill ${skill.name}`);

    const head = card.createDiv({ cls: "skill-shelf-card-head" });
    head.createDiv({ cls: "skill-shelf-card-name", text: skill.name });

    const warning = skillWarning(skill.description);
    if (warning) {
      const dot = head.createDiv({ cls: "skill-shelf-dot is-warning" });
      dot.setAttribute("title", warning);
      dot.setAttribute("aria-label", warning);
    }

    card.createDiv({
      cls: "skill-shelf-desc",
      text: skill.description.length > 0 ? skill.description : "No description yet."
    });
    card.createDiv({ cls: "skill-shelf-path", text: skill.file.path });

    card.addEventListener("dragstart", (ev: DragEvent) => {
      if (!ev.dataTransfer) return;
      ev.dataTransfer.effectAllowed = "copyMove";
      ev.dataTransfer.setData(SKILL_PATH, skill.file.path);
      ev.dataTransfer.setData("text/plain", skill.name);
      card.addClass("is-dragging");
    });
    card.addEventListener("dragend", () => card.removeClass("is-dragging"));
    card.addEventListener("click", () => this.openFile(skill.file));
    card.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        this.openFile(skill.file);
      }
    });

    return card;
  }

  private renderBin(): HTMLElement {
    const bin = createDiv({
      cls: "skill-shelf-bin",
      text: "Drop a skill chip here to remove it from its agent"
    });

    bin.addEventListener("dragover", (ev: DragEvent) => {
      if (!hasType(ev, FROM_AGENT)) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
      bin.addClass("is-drop-target");
    });
    bin.addEventListener("dragleave", () => bin.removeClass("is-drop-target"));
    bin.addEventListener("drop", (ev: DragEvent) => {
      ev.preventDefault();
      bin.removeClass("is-drop-target");
      void this.removeDroppedChip(ev);
    });

    return bin;
  }

  private findSkillByName(entry: string): SkillCardData | undefined {
    const key = skillKey(entry);
    return this.board?.skills.find((candidate) => skillKey(candidate.name) === key);
  }

  private async dropOnAgent(ev: DragEvent, agent: AgentCardData): Promise<void> {
    if (!ev.dataTransfer) return;
    const path = ev.dataTransfer.getData(SKILL_PATH);
    const skill = path
      ? this.board?.skills.find((candidate) => candidate.file.path === path)
      : undefined;
    if (!skill) return;

    const sourcePath = ev.dataTransfer.getData(FROM_AGENT);
    if (sourcePath === agent.file.path) return;

    await addSkillToAgent(this.app, agent.file, skill);

    if (sourcePath.length > 0) {
      const source = this.board?.agents.find((candidate) => candidate.file.path === sourcePath);
      if (source) {
        await removeSkillFromAgent(this.app, source.file, skill.name);
      }
    }

    this.scheduleRender();
  }

  private async removeDroppedChip(ev: DragEvent): Promise<void> {
    if (!ev.dataTransfer) return;
    const agentPath = ev.dataTransfer.getData(FROM_AGENT);
    if (agentPath.length === 0) return;

    const agent = this.board?.agents.find((candidate) => candidate.file.path === agentPath);
    if (!agent) return;

    const path = ev.dataTransfer.getData(SKILL_PATH);
    const skill = path
      ? this.board?.skills.find((candidate) => candidate.file.path === path)
      : undefined;
    const label = ev.dataTransfer.getData("text/plain");
    const name = skill ? skill.name : label;
    if (name.trim().length === 0) return;

    await removeSkillFromAgent(this.app, agent.file, name);
    this.scheduleRender();
  }

  private openFile(file: TFile): void {
    void this.app.workspace.getLeaf("tab").openFile(file);
  }
}

function hasType(ev: DragEvent, type: string): boolean {
  const types = ev.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).indexOf(type) >= 0;
}
