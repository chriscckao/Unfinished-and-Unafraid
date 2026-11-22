PROJECT WEBSITE — HOW IT'S ORGANIZED

index.html               The page itself (header, menus). Rarely needs editing.
style.css                The design: fonts, spacing, positions, phone layout.
script.js                Builds the page from the content files. Lists the three characters at the top.
content/les-wright.txt   Everything in Les's section: photos, positions, captions, text.
images/                  Photo files. The current ones are low-resolution placeholders
                         cut from the Figma mockups; replace them with your originals
                         (same file names, or update the names in the content file).

EDITING A CHARACTER
Open content/les-wright.txt in any plain text editor (TextEdit in plain-text mode,
VS Code, Notepad). Instructions are at the top of the file.

PREVIEWING ON YOUR OWN COMPUTER
Browsers won't load the content files when you double-click index.html.
Open a terminal in this folder and run:

    python3 -m http.server

then visit http://localhost:8000 in your browser.
