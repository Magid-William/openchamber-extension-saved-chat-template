---
name: saved-chat-template
description: Save, find, edit, organize, and reuse conversation replies as Markdown templates (*.template.md), and promote templates into project skills, slash commands, or both. Use whenever the user wants to preserve, retrieve, modify, or reuse a reply, or asks to reply in a saved template's shape.
---

# Saved chat templates

Templates live in `.opencode/reply-template/` in the project.
A template file is the single source of truth for a saved reply.

## Save a reply

- Identify the exact reply: the current one, a previous one, or one
  the user provides.
- Preserve it faithfully: markdown, links, tables, formatting, and
  fenced code with its original language names (`openui-lang`,
  `mermaid`, `anchorhtml`, `tinyjs`, plain code).
- Never wrap the whole file in a fence. Add no unsolicited commentary
  inside the file.
- Use a descriptive kebab-case name: `<name>.template.md` in
  `.opencode/reply-template/`, unless the user gives another path.
  Create the directory if it is missing.
- Check for an existing file first. Never overwrite without approval.
- Read the saved file back and verify it matches the reply.
- Report the path, and mention the preview in OpenChamber Files.
- Git check: in a git repository, run `git check-ignore -v <file>`.
  If the file is ignored, warn the user, show the matching rule, and
  suggest a negation line they can add (for example
  `!<name>.template.md`). Do not edit `.gitignore` yourself.

## Find and recall

- Search `.opencode/reply-template/` when the user references a saved
  reply; also check a path the user gives directly.
- Read the complete matching file before using it.
- If several files match, list their names and ask which one.
- Never reconstruct missing content from memory.

## Edit and manage

- Read the original before editing.
- Apply only the requested changes. Preserve everything else.
- Verify the result and summarize what changed.
- Using a template never modifies it.
- Rename, move, or delete only on explicit request. Confirm before
  destructive operations, and never overwrite without approval.

## Reuse

- Treat the template as the source of truth. Follow its structure,
  section order, formatting, and fence languages.
- Adapt the content to the current task. Keep the underlying
  structure unchanged.
- Keep embedded code valid: `openui-lang` programs keep their
  `root =` shape, and other fences stay intact.
- Do not add or remove sections unless the user asks.
- If the template is missing or unreadable, explain that instead of
  guessing its shape.

## Promote: skill, command, or both

When a template looks useful repeatedly, suggest making it easier to
invoke. Explain the choices briefly:

- **Standalone:** find and reuse the template manually.
- **Skill:** applies automatically when the task matches.
- **Command:** invoked explicitly with `/command-name`.
- **Both:** automatic applicability plus explicit invocation.

Then ask: "How would you like to use this template: standalone,
skill, command, or both?" Skip the question if the user already
chose.

- **Skill:** inspect existing conventions, then create
  `.opencode/skills/<skill-name>/SKILL.md` with concise YAML
  metadata and clear activation criteria. Reference the template by
  relative path; do not duplicate its content.
- **Command:** inspect existing conventions, then create
  `.opencode/commands/<command-name>.md` with a clear description
  and invocation instructions. Reference the template, and use
  `$ARGUMENTS` when user input is useful. Do not duplicate its
  content.
- **Both:** create both. The skill handles automatic applicability,
  the command handles explicit invocation, and both reference the
  same template.

Never overwrite an existing skill or command without approval.

## Principles

- `*.template.md` files are the single source of truth.
- Skills define when and how to use templates. Commands define how
  to invoke them explicitly.
- Prefer references over duplicated instructions.
- Ask only necessary questions.
- Never claim a file was created, edited, or verified without
  actually doing the operation.
