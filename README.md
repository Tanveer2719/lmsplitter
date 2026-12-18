# PDF Topic Splitter

A browser-based tool to split PDF files into subject/topics by question number range. All processing happens locally in your browser - no files are uploaded.

## Features

- **Auto-detect question pages**: Automatically finds where each question number appears in the PDF
- **Bangla digit support**: Recognizes both Bengali numerals (০-৯) and Western digits (0-9)
- **Manual adjustment**: Edit page ranges manually if auto-detection misses anything
- **Individual downloads**: Download each topic as a separate PDF
- **ZIP download**: Download all topics as a single ZIP file
- **Responsive design**: Works on mobile and desktop

## How to Use

1. Upload a PDF file (click or drag & drop)
2. Wait for page detection to complete
3. Review and adjust the topic page ranges if needed
4. Click "Download all (ZIP)" for all topics, or "Download" on individual topics

## Deployment

This project is structured for GitHub Pages. To deploy:

1. Push these files to a GitHub repository
2. Go to Settings > Pages
3. Select the `main` branch / `(root)` folder
4. Your site will be published at `https://<username>.github.io/<repo>/`

## Files

- `index.html` - Main HTML page
- `style.css` - Styles and responsive design
- `app.js` - JavaScript logic for PDF splitting
- `README.md` - This file