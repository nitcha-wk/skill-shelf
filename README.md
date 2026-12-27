# Skill Shelf

Your agents forget things, so you keep notes for them. Then the notes fill with half-made lists, and nobody can tell which agent is carrying too much.

Skill Shelf is a small Obsidian board for that mess. Agents are cards. Skills are cards. Drag a skill onto an agent and one line appears in that agent's note. Drag it off and the line goes away. The board and your files always say the same thing.

An agent is a person with a job. A skill is one thing that person knows how to do.

![Skill Shelf demo](docs/demo.gif)

*(Placeholder: the 15 second gif is not recorded yet. It will show a skill card being dragged onto an agent card, then the agent note's frontmatter changing, then a red dot appearing on an overloaded agent.)*

## What it does

- **Sidebar board.** Agent cards show a name, how many skills they hold, and a status dot. Skill cards show the name and the one line that describes when to use them.
- **Drag to add, drag to remove.** Dropping a skill on an agent writes it into the note's `skills:` list under the `---` header. Dropping a chip on another agent moves it. Dropping it on the bin removes the line.
- **Warnings, not dashboards.** A red dot with a hover reason appears when an agent holds more than 8 skills, or when a skill description does not start with `Use when ...`.

Where things live: agent notes in `Agents/`, skills in `Skills/`, one folder per skill with a `SKILL.md` inside. Those two folder names are the defaults. To change them, open `.obsidian/plugins/skill-shelf/data.json` after the first load and edit `agentsFolder`, `skillsFolder`, or `maxSkillsPerAgent`.

## Install for development

1. Install Node.js LTS from [nodejs.org](https://nodejs.org). This machine did not have `node` or `npm` at scaffold time, so this step is required before a build.
2. Open Terminal in the `skill-shelf/` folder.
3. Run `npm install` to download the build tools. This creates `node_modules/` and does not touch your vault.
4. Run `npm run build`. It checks the TypeScript and writes `main.js`.
5. Create the plugin folder in your vault: `<YourVault>/.obsidian/plugins/skill-shelf/`.
6. Copy `main.js`, `manifest.json`, `styles.css` and `versions.json` into that folder. (Optional: symlink the whole `skill-shelf/` folder there instead, then `npm run dev` rebuilds on save.)
7. In Obsidian, open Settings, then Community plugins, and turn off Restricted mode if it is on.
8. Click the refresh icon under Installed plugins, find Skill Shelf, and enable it.
9. Click the library icon in the left ribbon, or run "Skill Shelf: Open Skill Shelf" from the command palette.

Prefer to try it without your own notes? Open `docs/demo-vault/` as a vault in Obsidian (File, Open vault, Open folder as vault).

## Install with BRAT (before community store approval)

1. Install **BRAT** from Obsidian's community plugins and enable it.
2. Open the command palette and run **BRAT: Add a beta plugin for testing**.
3. Paste the GitHub address of this repository.
4. Click **Add plugin** and wait for BRAT to download the latest release.
5. Enable **Skill Shelf** in Settings, Community plugins.
6. Open it from the ribbon library icon.

BRAT needs a GitHub repository with at least one release containing `main.js`, `manifest.json` and `styles.css`. That repository does not exist yet, so this path is documented but untested.

## What it deliberately does not do

- **No AI, no network, no keys, no accounts, no telemetry.** Everything is local files. This keeps community review simple and your vault private.
- **No chatbot panel.** The board is the interface.
- **No settings screen, graph, or dashboards.** V1 stays at three features.
- **No automatic tidying.** It will not rename skills, rewrite descriptions, or decide which agent should own what. You do.
- **No agent routing or profiles.** That belongs to the agents themselves.
- **Not tested on mobile.** It should run there (`isDesktopOnly` is false), but drag and drop on touch screens is unverified.

## Project shape

```
skill-shelf/
  src/main.ts      plugin entry, ribbon icon, command
  src/view.ts      sidebar board, drag and drop
  src/board.ts     reading notes and skills, writing frontmatter
  styles.css
  manifest.json
  versions.json
  docs/demo-vault/
```

## License

MIT. See [LICENSE](LICENSE).
