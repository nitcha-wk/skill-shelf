# Contributing

Skill Shelf is small on purpose. Three features, no network, no AI. Please keep it that way.

## Set up

1. Install Node.js LTS and run `npm install` in the repo root.
2. Run `npm run dev` while you work. It rebuilds `main.js` on every save.
3. Copy or symlink this folder into a test vault at `.obsidian/plugins/skill-shelf/`.
4. Open `docs/demo-vault/` as a vault if you do not want to use your own notes.
5. Enable the plugin and reload Obsidian after each build (`Cmd+R` on macOS).

## What a good change looks like

- **Board and files stay in sync.** Any UI action must end with the note saved. Never keep a skill state only in memory.
- **One line per skill.** A skill entry in frontmatter is a wiki link with an alias, for example `[[Skills/source-checking/SKILL|Source checking]]`.
- **Read with the API.** Use `metadataCache` for frontmatter and `fileManager.processFrontMatter` for writes, so Obsidian stays the only parser.
- **No new dependencies** unless there is no way around it. V1 ships one bundled entry file.
- **Plain words in the UI.** "Drop a skill here", not "instantiate a capability binding".
- **Theme colors only.** Use Obsidian CSS variables such as `--text-muted`, not fixed colors, so light and dark themes both work.

## Adding a skill example

1. Create `docs/demo-vault/Skills/your-skill/SKILL.md`.
2. Give it frontmatter with `name` and `description`.
3. Start the description with `Use when ...` and say when the skill applies, not what it is.
4. Link it from an agent note if you want it visible on the board.

## Before a pull request

1. Run `npm run build` and fix every TypeScript error.
2. Test add, move, and remove on the demo vault.
3. Check the warning dot appears above the skill limit and on a description without `Use when ...`.
4. Write one short paragraph on what you tested and what you did not.

## License

By contributing you agree your work is released under the MIT license.
