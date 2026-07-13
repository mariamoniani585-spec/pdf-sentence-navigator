# PDF Sentence Navigator

A Chrome Extension (Manifest V3) that opens a local PDF and lets the user navigate through sentences with the keyboard.

## Features

- **Tab** — move to the next sentence
- **Shift + Tab** — move to the previous sentence
- The active sentence is highlighted directly over the PDF page
- All PDF processing happens locally in the browser
- No PDF text is sent to an external server
- Built with Mozilla PDF.js

## Install in Chrome

1. Download and extract this project.
2. Open Chrome.
3. Go to `chrome://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the `pdf-sentence-navigator` folder.

## Use

1. Click the extension icon.
2. Click **Open PDF Navigator**.
3. Click **Choose PDF**.
4. Select a text-based PDF.
5. Press **Tab** for the next sentence.
6. Press **Shift + Tab** for the previous sentence.

## Notes

- Scanned PDFs without a selectable text layer may not produce sentences.
- Chrome's built-in PDF viewer is isolated from ordinary content scripts, so this extension uses its own local PDF.js viewer.
- Highlighting is based on PDF text items. In some PDFs, one text item can contain parts of neighboring sentences, so the visual highlight can occasionally be slightly wider than one exact sentence.

## Project structure

```text
pdf-sentence-navigator/
├── manifest.json
├── background.js
├── popup.html
├── popup.js
├── viewer.html
├── viewer.js
├── styles.css
├── README.md
└── pdfjs/
    ├── pdf.mjs
    ├── pdf.worker.mjs
    └── viewer.css
```
