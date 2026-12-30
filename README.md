# OpenUI Designer

OpenUI Designer shows a preview of a template file in OpenChamber Files.
You open a `.template.md` file. Files shows the result.

![OpenUI Designer shows a template preview in Files](docs/preview.png)

# Why?

An agent can write an OpenUI block as text.
Text alone does not show the final layout.
You must use the text first to see errors in layout or in content.
This extension shows the result in Files.
It shows the blocks and diagrams as in chat.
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

## Contents

- [Why?](#why)
- [Templates in Files](#templates-in-files)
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
