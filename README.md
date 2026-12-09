# Fluid Reader

A reading and note-taking app for legal documents. Read a document on one side, build your notes on the other, and keep every quote tied to the exact place it came from.

## What it does
- **Document and notes side by side.** Drag the divider to make either side bigger, or press Document / Both / Notes (Alt+1, Alt+2, Alt+3).
- **Notebook view.** Notes and quotes read top to bottom under headings. Quotes keep a citation back to the exact place in the source. A Board view lays the same notes out as cards.
- **Quick notes.** Press N while reading; the note remembers the page. Type @ in a note to link it to another note or quote. Simple formatting: bold, italic, lists and checklists.
- **Margin markers.** Show where your notes and quotes come from in the document.
- **PDF mark-up with the mouse.** Highlight, underline, strike through, sticky notes, text boxes, boxes, arrows and pen. Save a copy of the PDF with your marks, including Hindi (Devanagari) text.
- **PDF highlights to notes.** Drag a highlight from the page into the notebook or onto the board, or click it and choose Quote into notes. Quoting PDF text also highlights it, and a linked highlight takes you back to its quote.
- **Many documents in one project.** PDF, DOCX and text files, search across documents and notes, defined terms, folding and comparing two documents side by side.
- **Projects and history.** Several projects, automatic saving, and restoring an earlier version.
- **Export.** A DOCX or Markdown outline in notebook order, with every citation.

## Running it
Open `index.html` in a modern web browser, or serve the folder with any static web server. Keep the `vendor` and `fonts` folders next to `index.html`.

Everything the app needs is in this folder. It makes no network requests and works without an internet connection. Your documents and notes stay on your computer: projects are kept in the browser's own storage. Use Menu (⋯), Save project to keep a file you can open again later.

## Files
- `index.html`: the app.
- `fonts/`: the interface fonts (Instrument Sans, Source Serif 4) and the font used to write Hindi into saved PDFs (Noto Sans Devanagari). All are under the SIL Open Font License; see the `*OFL.txt` files.
- `vendor/`: open-source libraries used to read and write files: pdf.js and its worker (Apache License 2.0), pdf-lib and fontkit (MIT), mammoth (BSD 2-Clause) and regenerator-runtime (MIT). Their licence texts are in `vendor/LICENSES.txt`.
