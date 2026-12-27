import { App, TFile, TFolder } from "obsidian";

/**
 * Folder names and the skill limit live here. V1 has no settings screen on
 * purpose, so these are the starting values. A power user can change them in
 * .obsidian/plugins/skill-shelf/data.json after the plugin has loaded once.
 */
export interface SkillShelfSettings {
  agentsFolder: string;
  skillsFolder: string;
  maxSkillsPerAgent: number;
}

export const DEFAULT_SETTINGS: SkillShelfSettings = {
  agentsFolder: "Agents",
  skillsFolder: "Skills",
  maxSkillsPerAgent: 8
};

export interface AgentCardData {
  file: TFile;
  skills: string[];
}

export interface SkillCardData {
  file: TFile;
  name: string;
  description: string;
}

export interface BoardData {
  agents: AgentCardData[];
  skills: SkillCardData[];
}

/** Turn whatever sits in frontmatter.skills into a clean list of strings. */
export function normalizeSkillList(value: unknown): string[] {
  if (Array.isArray(value)) {
    const result: string[] = [];
    for (const item of value) {
      if (typeof item === "string" && item.trim().length > 0) {
        result.push(item.trim());
      }
    }
    return result;
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }
  return [];
}

/** A skill name shown to people: alias from a link, else the plain text. */
export function displaySkillName(entry: string): string {
  const trimmed = entry.trim();
  const link = /^\[\[([^\]]+)\]\]$/.exec(trimmed);
  if (!link) return trimmed;

  const parts = link[1].split("|");
  if (parts.length > 1 && parts[1].trim().length > 0) {
    return parts[1].trim();
  }

  const segments = parts[0].split("/").filter((segment) => segment.length > 0);
  let target = (segments.pop() ?? parts[0]).replace(/\.md$/i, "");
  if (/^skill$/i.test(target) && segments.length > 0) {
    target = segments.pop() ?? target;
  }
  return target;
}

/** Used to compare an agent's stored skill line with a skill card. */
export function skillKey(value: string): string {
  return displaySkillName(value).toLowerCase();
}

/** Hover reason for a skill whose description AI cannot pick up. */
export function skillWarning(description: string): string | null {
  const trimmed = description.trim();
  if (trimmed.length === 0) {
    return "No description yet. Write one line starting with \"Use when ...\".";
  }
  if (!/^use when\b/i.test(trimmed)) {
    return "Description should start with \"Use when ...\". AI picks skills from this line only.";
  }
  return null;
}

export async function loadBoard(app: App, settings: SkillShelfSettings): Promise<BoardData> {
  const agents = collectAgents(app, settings);
  const skills = await collectSkills(app, settings);
  return { agents, skills };
}

export function collectAgents(app: App, settings: SkillShelfSettings): AgentCardData[] {
  const folder = app.vault.getAbstractFileByPath(settings.agentsFolder);
  if (!(folder instanceof TFolder)) return [];

  const agents: AgentCardData[] = [];
  for (const child of folder.children) {
    if (!(child instanceof TFile)) continue;
    if (child.extension !== "md" || child.name === "SKILL.md") continue;
    const cache = app.metadataCache.getFileCache(child);
    agents.push({
      file: child,
      skills: normalizeSkillList(cache?.frontmatter?.skills)
    });
  }

  agents.sort((a, b) => a.file.basename.localeCompare(b.file.basename));
  return agents;
}

export async function collectSkills(app: App, settings: SkillShelfSettings): Promise<SkillCardData[]> {
  const folder = app.vault.getAbstractFileByPath(settings.skillsFolder);
  if (!(folder instanceof TFolder)) return [];

  const files: TFile[] = [];
  collectSkillFiles(folder, files);

  const skills: SkillCardData[] = [];
  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const frontmatter: Record<string, unknown> = cache?.frontmatter ?? {};
    const fallback = await firstMeaningfulLine(app, file);
    const name = readString(frontmatter.name) || parentFolderName(file) || file.basename;
    const description =
      readString(frontmatter.description) || readString(frontmatter.summary) || fallback;
    skills.push({ file, name, description });
  }

  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

/** Add one skill line to an agent note. Safe to call twice. */
export async function addSkillToAgent(
  app: App,
  agentFile: TFile,
  skill: SkillCardData
): Promise<void> {
  const entry = `[[${skill.file.path.replace(/\.md$/i, "")}|${skill.name}]]`;
  const key = skillKey(skill.name);

  await app.fileManager.processFrontMatter(agentFile, (frontmatter: Record<string, unknown>) => {
    const current = normalizeSkillList(frontmatter.skills);
    if (current.some((value) => skillKey(value) === key)) {
      frontmatter.skills = current;
      return;
    }
    current.push(entry);
    frontmatter.skills = current;
  });
}

/** Remove one skill line from an agent note. Safe to call twice. */
export async function removeSkillFromAgent(
  app: App,
  agentFile: TFile,
  nameOrKey: string
): Promise<void> {
  const key = skillKey(nameOrKey);

  await app.fileManager.processFrontMatter(agentFile, (frontmatter: Record<string, unknown>) => {
    const current = normalizeSkillList(frontmatter.skills);
    const next = current.filter((value) => skillKey(value) !== key);
    if (next.length === 0) {
      delete frontmatter.skills;
    } else {
      frontmatter.skills = next;
    }
  });
}

function collectSkillFiles(folder: TFolder, out: TFile[]): void {
  for (const child of folder.children) {
    if (child instanceof TFolder) {
      collectSkillFiles(child, out);
    } else if (child instanceof TFile && child.name === "SKILL.md") {
      out.push(child);
    }
  }
}

function parentFolderName(file: TFile): string {
  const parent = file.parent;
  if (!parent || parent.path === "/" || parent.path.length === 0) return "";
  return parent.name;
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Skip frontmatter and headings, take the first real sentence. */
async function firstMeaningfulLine(app: App, file: TFile): Promise<string> {
  const text = await app.vault.cachedRead(file);
  const lines = text.split("\n");

  let index = 0;
  if (lines[0]?.trim() === "---") {
    index = 1;
    while (index < lines.length && lines[index].trim() !== "---") index += 1;
    index += 1;
  }

  for (; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0 || line === "---" || line.startsWith("#")) continue;
    return line.replace(/^[-*]\s+/, "");
  }
  return "";
}
