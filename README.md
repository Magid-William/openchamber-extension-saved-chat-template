# OpenUI Designer

OpenUI Designer shows a preview of OpenUI text in OpenChamber.
You give text to the panel. The panel shows the result.

![OpenUI Designer shows a lesson preview](docs/preview.png)

# Why?

An agent can write an OpenUI block as text.
Text alone does not show the final layout.
You must use the text first to see errors in layout or in content.
This panel shows the result in OpenChamber.
You paste a program or a response in the panel.
The panel shows the blocks and diagrams as in chat.
You can fix the text and see the new result at once.
Lesson authors can test a lesson block before a student sees it.
You can also test a normal model response.
Copy or download the corrected text after the test.

# Templates in Files

Name a template file with the suffix `.template.md`.
Example: `reply.template.md`, `lesson.template.md`.
The file is normal Markdown in every other tool.

Open a `.template.md` file in Files.
OpenChamber shows the OpenUI Designer preview in place of its own preview.
Use the Preview button in the panel to switch between the preview and the source text.
Edit the source and save with Cmd/Ctrl+S, or let auto-save save for you.
Use the eye button at the top of Files to switch to the host source view.
Your edits move with you.

The panel also has a template explorer.
It lists only `.template.md` files and the folders that contain them.
Use a file's More actions menu in Files, and select Preview in OpenUI Designer, to open the file in the panel.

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
7. Select the OpenUI Designer icon to open the panel.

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
7. Open the panel. Confirm that you see the starter preview.

If you cannot operate the app interface, stop at step 4.
Ask the user to do steps 5 to 7.
Do not delete user files.
```

# License

You may use this project under the MIT License.
See the LICENSE file for the full text.
The file `panel/share-document.js` comes from the OpenChamber project.
Bohdan Triapitsyn holds the copyright for that file.
The MIT License also applies to that file.
