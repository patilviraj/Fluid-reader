# Fluid Reader

A reading and note-taking app for legal documents. Read a document on one side, build your notes on the other, and keep every quote tied to the exact place it came from.

## What it does
- **Case folders.** Each case is a folder of its own on the Cases screen (folder button at the top left), with its court, case number, parties and next hearing, and an upcoming hearings list. Inside a case, the Files panel holds folders such as Pleadings, Exhibits, Evidence, Orders and judgments, Drafts, Research and Correspondence. Drag files between folders, drop files or a whole folder from the computer, and open files as tabs. Files are sorted by name, photos (JPG, PNG) become PDF pages, and adding the same file twice is caught.
- **Exhibits.** Mark a file as Exh. P-1, D-1, C-1 or any number; quotes from it are cited as "Exh. P-1, p.2". The Exhibit list saves as a DOCX table, and Save PDF with marks can stamp the mark on page 1.
- **Backup and a second computer.** Menu, Back up all cases saves every case with its PDFs in one file; Restore from a backup brings cases back on this or another computer, without overwriting quietly. The installed app can back up automatically to a folder, keeping the last 10; choose a folder your cloud storage keeps in sync to carry cases between computers.
- **List of dates and events.** Select text and choose Date; the date is read from the text (3.3.2014, 3rd March 2014, March 2014, Devanagari digits). Dates, beside Notebook and Board, shows the chronology with sources, and saves as a DOCX table.
- **Paper book.** Menu, Make a paper book joins the case's files into one PDF for the court: title page, index with page ranges, page numbers on every page, bookmarks and exhibit stamps.
- **Marathi.** Scanned pages can be read in Marathi as well as English and Hindi, and Marathi and Hindi file names are sorted into the right folders.
- **Search map.** While searching, marks beside the scroll bar show where the words come up; the list of hits can be clicked, dragged into the notes, or quoted all at once.
- **Document and notes side by side.** Drag the divider to make either side bigger, or press Document / Both / Notes (Alt+1, Alt+2, Alt+3).
- **Notebook view.** Notes and quotes read top to bottom under headings. Quotes keep a citation back to the exact place in the source. A Board view lays the same notes out as cards.
- **Quick notes.** Press N while reading; the note remembers the page. Type @ in a note to link it to another note or quote. Simple formatting: bold, italic, lists and checklists.
- **Margin markers.** Show where your notes and quotes come from in the document.
- **PDF mark-up with the mouse.** Highlight, underline, strike through, sticky notes, text boxes, boxes, arrows and pen. Save a copy of the PDF with your marks, including Hindi (Devanagari) text.
- **PDF highlights to notes.** Drag a highlight from the page into the notebook or onto the board, or click it and choose Quote into notes. Quoting PDF text also highlights it, and a linked highlight takes you back to its quote.
- **Connect notes to the document.** Point at a note and drag the dot on its left edge to a sentence in the document, a highlight or another card. Or drag selected text or a highlight onto a note. Lines show each connection when you point at or select a card.
- **Living quotes.** Grow or trim a quote by a sentence at either end. Rest the pointer on a citation to read the passage around it without leaving your notes. Clicking a citation flashes the exact words in the document.
- **Fold PDF pages.** Hide everything between two passages, even mid-page, so distant parts of a document sit together. Or show only the pages you have marked.
- **Link two passages.** Connect a passage to another one in any document; a margin marker opens the other end side by side.
- **All marks.** One list of every highlight, mark and link across all documents, with filters, search and Quote into notes.
- **Board tools.** Drag from a card's handle to another card to link them, Shift+drag to select several cards, then group, line up or delete them, and press F to fit everything on screen.
- **Scanned PDFs (OCR).** If a PDF is a scan, choose Recognise text. The words are read in English, Hindi, Marathi or a mix, on your own computer, so you can select, highlight, quote, link and search them. Save PDF with marks then also makes the scan searchable in other PDF readers.
- **Keeps your place.** Each document reopens where you were reading, also after zooming, reloading or switching between pages and plain text. Search results flash the exact words on the page.
- **Move PDF marks.** With Select, drag a sticky note, text, box, arrow or drawing to a new spot.
- **Copy with citation.** Ctrl+C on a quote copies it with its citation, ready to paste into a draft. Citations use the judgment's own paragraph numbers when it has them, and show ranges such as pp.1–2.
- **Safe with your work.** Unsaved words are written when the window closes; you are warned if the same project is open in two windows, or if the browser would not keep a PDF. Long PDFs use little memory.
- **Many documents in one project.** PDF, DOCX and text files, search across documents and notes, defined terms, folding and comparing two documents side by side.
- **Projects and history.** Several projects, automatic saving, and restoring an earlier version.
- **Export.** A DOCX or Markdown outline in notebook order, with every citation.

## Windows app (prototype)
Download it from this repository's **Releases** page:
- `Fluid-Reader-Setup-<version>.exe` installs it with a Start menu entry and a desktop shortcut.
- `Fluid-Reader-Portable-<version>.exe` runs without installing.

The prototype is not code-signed yet, so the first time Windows may show "Windows protected your PC": click **More info**, then **Run anyway**. Cases save automatically to `Documents\Fluid Reader`, backups to `Documents\Fluid Reader\Backups`. To bring cases over from another copy of the app, use Menu, Back up all cases there and Menu, Restore from a backup here.

The `desktop/` folder holds the small Windows shell around `index.html` (Electron, MIT License). GitHub builds the `.exe` files on every push to `main`. When the version in `desktop/package.json` changes, it also makes a new prototype release on the Releases page. To build it yourself on Windows: `cd desktop`, `npm ci`, `npm run dist`.

## Android app (prototype)
Download `Fluid-Reader-<version>.apk` from the **Releases** page on the phone or tablet and open it. Android asks once to allow installing apps from your browser or file manager: allow it, then tap **Install**. Android 10 or newer is needed.

- Files you save (projects, backups, Word and PDF exports, paper books) go to **Download/Fluid Reader**.
- To add a PDF from another app (email, a messaging app, the file manager), use **Share** or **Open with** and choose **Fluid Reader**.
- The Back button closes the open menu or dialog.
- Cases are kept inside the app. Uninstalling it deletes them, so use Menu, Back up all cases first. The same backup file restores on a computer and the other way round.
- The app has no internet permission, so nothing leaves the device.

The `android/` folder holds the Android shell (a WebView that serves the app from its own files). GitHub builds the `.apk` and tests it on an Android emulator on every push to `main`. The prototype is signed with the key in `android/prototype.keystore`. Before sharing the app widely, make a private key and store it in the repository's secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`); the build then uses it instead. Phones that have the prototype key's app must uninstall it before installing one signed with a new key.

## Running it in a browser
Open `index.html` in a modern web browser, or serve the folder with any static web server. Keep the `vendor` and `fonts` folders next to `index.html`. Text recognition for scanned PDFs runs in the installed app or when the folder is served by a web server; browsers block it when `index.html` is opened straight from a folder.

Everything the app needs is in this folder. It makes no network requests and works without an internet connection. Your documents and notes stay on your computer: projects are kept in the browser's own storage. Use Menu (⋯), Save project to keep a file you can open again later.

## Files
- `index.html`: the app.
- `android/`: the Android app shell (`MainActivity.java`, `android-shim.js`) and its emulator test (`android/ci`).
- `desktop/`: the Windows app shell (`main.js`, `preload.js`) and its build settings; `.github/workflows/desktop.yml` builds it.
- `fonts/`: the interface fonts (Instrument Sans, Source Serif 4) and the font used to write Hindi into saved PDFs (Noto Sans Devanagari). All are under the SIL Open Font License; see the `*OFL.txt` files.
- `vendor/`: open-source libraries used to read and write files: pdf.js and its worker (Apache License 2.0), pdf-lib and fontkit (MIT), mammoth (BSD 2-Clause) and regenerator-runtime (MIT). Their licence texts are in `vendor/LICENSES.txt`.
- `vendor/ocr/`: text recognition for scanned pages: tesseract.js and tesseract.js-core with English, Hindi and Marathi language data (Apache License 2.0, see `vendor/ocr/LICENSE.txt`).
