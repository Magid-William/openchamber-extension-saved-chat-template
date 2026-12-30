---
name: saved-chat-template
description: Save a chat reply as a reusable *.template.md file, and reply in a saved template's shape when asked. Use when the user asks to save a reply/response as a template, asks for a reply in the shape of a *.template.md file, or points at a template file to follow or update.
---

# Saved chat template

A template is one finished reply saved as a file, so the same reply
shape can be reused later. Templates preview in OpenChamber Files.

## Save a reply as a template

1. Take the reply exactly as written.
   - Preserve the markdown and every fenced block verbatim, including
     fence names such as `openui-lang`, `mermaid`, `anchorhtml`,
     `tinyjs`, and plain code fences.
   - Do not wrap the whole file in a fence.
   - Do not add commentary inside the file.
2. Name the file `<name>.template.md`.
   - Put it where the user says. If the user does not say, use the
     project root and say so.
   - If the file already exists, tell the user and ask before
     overwriting it.
3. Write the file.
4. Check git (only if this is a git repository):
   - Run `git check-ignore -v <file>`.
   - If it prints a rule, the file is ignored: warn the user, show the
     matching rule, and suggest a negation line they can add, for
     example `!<name>.template.md`.
   - Do not edit `.gitignore` yourself.
5. Tell the user the saved path. Mention they can open it in Files to
   preview it, and commit it so the template is kept.

## Reply using a template

1. Read the whole template file first.
2. Follow its structure: same sections, same order, same fences.
3. Fill in the content for the current request.
   - Keep every `openui-lang` program valid (its `root =` shape and
     statements stay intact).
   - Keep the fence names exactly as they are.
4. Do not add or remove sections unless the user asks.
5. Do not change the template file while only using it. Change it
   only when the user asks for an update, then save and run the git
   check from the save steps again.

If the template file the user names does not exist or cannot be read,
say so plainly instead of guessing its shape.
