# OpenUI Designer

OpenUI Designer shows a preview of a template file in OpenChamber Files.
You open a `.template.md` file. Files shows the result.

> **Important: the preview is close, not exact.** It draws with a saved
> copy of the chat drawing from OpenChamber 2.12.1. It cannot use the
> live chat drawing, or extras from other add-ons you install.
> Same-as-chat can only be promised when the app itself offers live chat
> drawing to file previews. See [Preview limits](#preview-limits) below.

![OpenUI Designer shows a template preview in Files](docs/chat-snapshot.png)

# Why?

An agent can write an OpenUI block as text.
Text alone does not show the final layout.
You must use the text first to see errors in layout or in content.
This extension shows the result in Files.
It shows the blocks and diagrams rendered with a bundled snapshot of
OpenChamber's share renderer — close to chat, but not a live clone of it
(see [Preview limits](#preview-limits)).
You can fix the text and see the new result at once.
Lesson authors can test a lesson block before a student sees it.
You can also test a normal model response.

# Templates in Files

Name a template file with the suffix `.template.md`.
Example: `reply.template.md`, `lesson.template.md`.
The file is normal Markdown in every other tool.

Open a `.template.md` file in Files.
OpenChamber shows the OpenUI Designer preview in place of its own preview.
Use the eye button at the top of Files to switch between the preview and the source text.
Your edits move with you.
Edit the source and save with Cmd/Ctrl+S, or let auto-save save for you.

# Preview limits

Be honest about what this preview is:

- It renders with a **bundled snapshot** of OpenChamber's share renderer
  (from host 2.12.1, vendored 2026-12-29), not with the live chat
  renderer of the host you run. As the host evolves, chat and this
  preview can drift apart. The preview says so on a note under the file,
  and the note warns when the running host looks newer than the snapshot.
- It does **not** include anything other extensions add to chat:
  their UI blocks, inline widgets, link handling, or icon packs. A guest
  page cannot load another extension's renderer, so no preview built
  this way can promise "exactly as in chat" for extension content.
- A fence this preview does not recognize (for example a block fence from
  another extension) shows an explicit "not rendered in this preview"
  placeholder instead of silently wrong output. Plain code fences and
  `openui-lang` blocks render as before. Mermaid flowcharts render from a
  built-in subset (common flowchart syntax); unsupported Mermaid syntax
  shows the placeholder. See `docs/examples/coverage.template.md` for one
  element of each kind.
- To see a template exactly as chat renders it, send the file's text in
  a chat message in the same host.

A future fix needs OpenChamber itself to expose its chat renderer to
guests; until then, treat this preview as a close approximation and
reinstall when a newer extension build re-vendors the renderer.

## Contents

- [Why?](#why)
- [Templates in Files](#templates-in-files)
- [Preview limits](#preview-limits)
- [Installation](#installation)
- [License](#license)

# Installation

## For a person

1. Open OpenChamber.
2. Open Settings.
3. Select Extensions.
4. Select Add.
5. Enter this git address: `https://github.com/Magid-William/openui-designer.git`
6. Confirm the install.
7. Open a `.template.md` file in Files. Confirm that you see its preview.

You can also use a local folder.
Clone the repository to get the folder.
Then select the folder in step 4.

## For an agent

Copy the text below. Give the text to your agent.

```text
Install the OpenChamber extension OpenUI Designer.
Repository: https://github.com/Magid-William/openui-designer.git
Local path: ~/Projects/openui-designer

Do these steps:
1. Clone the repository if the local path does not exist.
2. Go to the local path.
3. Run: npm install
4. Run: npm run build
5. Open Settings, then Extensions, then Add in OpenChamber.
6. Select the local path as the extension folder.
7. Open a .template.md file in Files. Confirm that you see its preview.

If you cannot operate the app interface, stop at step 4.
Ask the user to do steps 5 to 7.
Do not delete user files.
```

# License

You may use this project under the MIT License.
See the LICENSE file for the full text.
The file `editor/share-document.js` comes from the OpenChamber project.
Bohdan Triapitsyn holds the copyright for that file.
The MIT License also applies to that file.
