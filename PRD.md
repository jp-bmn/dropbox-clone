# Product Requirements Document: Dropbox Clone

## Overview

This project is a functional clone of Dropbox's core file management experience, built from scratch as a learning exercise. The goal was to reverse-engineer how Dropbox handles one of its most fundamental workflows — uploading a file and immediately seeing it — then rebuild that experience with a clean, modern UI.

This is a personal educational project built by an amateur developer to sharpen full-stack skills across backend APIs, database design, file I/O, and frontend interactivity.

---

## Problem Statement

Dropbox makes uploading and managing files feel effortless. Files appear instantly after upload, previews load on hover, and deleting is a single click away. Recreating this experience from scratch teaches how these seemingly simple interactions require coordination between a server, a database, a filesystem, and a responsive frontend.

---

## Goals

| Goal | Description |
|------|-------------|
| **Learn by building** | Gain hands-on experience with Express.js, SQLite, Multer, and vanilla JavaScript by building a real, working product |
| **Recreate core Dropbox UX** | Upload a file, see it immediately in a "Recent Documents" list, preview it on hover, and delete it with one click |
| **Keep it simple** | No frameworks, no build tools, no external CSS libraries — just Node.js and the browser |
| **Make it demonstrable** | Build something clean enough to present and walk through in a live demo |

---

## Target User

The primary user is the developer (me) learning full-stack development. The secondary audience is anyone viewing the demo who wants to understand how a file hosting service works under the hood.

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Server** | Express 5 (Node.js) | Lightweight, widely used, easy to reason about |
| **Database** | SQLite3 | Zero-config, file-based, perfect for a single-user prototype |
| **File Upload** | Multer | De facto standard for handling `multipart/form-data` in Express |
| **PDF Rendering** | pdf.js 3.x (CDN) | Mozilla's open-source PDF renderer, works client-side |
| **Frontend** | Vanilla HTML/CSS/JS | No framework overhead — forces understanding of DOM APIs, fetch, and event handling |

---

## Features

### 1. File Upload (Drag-and-Drop)

**What it does:** Users can upload any file by dragging it onto the upload zone or clicking "Choose File." The file is saved to the server and appears in the Recent Documents list instantly.

**How it works:**
- The frontend captures the file via a hidden `<input type="file">` or the HTML5 Drag and Drop API
- An `XMLHttpRequest` sends the file as `multipart/form-data` to `POST /upload`
- Multer saves the file to the `uploads/` directory on disk
- The server stores metadata (filename, size, filepath) in SQLite and checks the user's storage quota (1 GB limit)
- On success, the frontend refreshes the file list and shows a toast notification
- A progress bar tracks upload percentage in real time

**Key decisions:**
- Used `XMLHttpRequest` instead of `fetch()` because `fetch` does not support upload progress events
- Multer saves files without extensions (as hash filenames) for security — the original filename is preserved in the database

---

### 2. Recent Documents List

**What it does:** Displays all uploaded files in a clean table, sorted by most recent. Each row shows the file name, a color-coded type icon, file size, upload date, and action buttons.

**How it works:**
- `GET /files` returns all file records from SQLite, ordered by `created_at DESC`
- The frontend renders each file as a grid row with four columns: Name, Size, Uploaded, Actions
- File type icons are color-coded by extension (red for PDF, blue for DOC, yellow for images, green for spreadsheets, etc.)
- File sizes are formatted as human-readable strings (B, KB, MB)

**Key decisions:**
- Used CSS Grid for the table layout instead of an HTML `<table>` for cleaner styling and responsive control
- The file list refreshes automatically after every upload or deletion — no manual refresh needed

---

### 3. Hover Preview (Images and PDFs)

**What it does:** When the user hovers over a file name, a thumbnail preview appears in a floating tooltip. Images show directly; PDFs render their first page.

**How it works:**
- The server exposes `GET /preview/:id`, which streams the file with the correct `Content-Type` header (determined from the original filename using the `mime-types` library)
- For images: the frontend loads the preview URL into an `<img>` tag inside the tooltip
- For PDFs: the frontend uses pdf.js to fetch the PDF, render page 1 onto a `<canvas>` element scaled to 300px width, and display the canvas in the tooltip
- For non-previewable files: shows a "No preview available" placeholder with the file type icon
- Previews are cached in memory after the first hover so repeat hovers are instant

**Key decisions:**
- Used a 300ms hover delay to prevent tooltips from flashing when the mouse moves quickly across the file list
- Event delegation on the file list container means hover behavior works automatically on newly added files without rebinding listeners
- The preview route only allows images and PDFs (returns HTTP 415 for other types) to avoid serving unsafe content inline
- Used pdf.js v3.x (not v4) because v3 works with inline `<script>` tags while v4 requires ES modules

---

### 4. File Deletion with Confirmation

**What it does:** Each file row has a trash can button. Clicking it opens a confirmation dialog. Confirming permanently deletes the file from both disk and database.

**How it works:**
- Clicking the trash can calls `confirmDelete(fileId, filename)`, which creates a modal overlay with "Delete file?" and Cancel/Delete buttons
- On confirm: sends `DELETE /files/:id` to the server
- The server deletes the physical file from `uploads/`, removes the database record, and decrements the user's `storage_used` counter
- The frontend refreshes the file list and shows a toast confirmation
- Clicking Cancel or clicking outside the dialog dismisses it without action

**Key decisions:**
- Hard delete (no trash/recycle bin) — keeps the scope simple and the storage accounting accurate
- The server uses `try/catch` around file deletion so that if the physical file is already missing, the database record still gets cleaned up
- Uses `MAX(0, storage_used - size)` to prevent the storage counter from going negative due to edge cases

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Serves the single-page frontend |
| `POST` | `/upload` | Accepts a file upload, stores it, returns `{ fileId }` |
| `GET` | `/files` | Returns all uploaded files as JSON |
| `GET` | `/download/:id` | Downloads a file with its original filename |
| `GET` | `/preview/:id` | Streams a file inline for preview (images and PDFs only) |
| `DELETE` | `/files/:id` | Permanently deletes a file from disk and database |

---

## Database Schema

### Users Table
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER (PK) | User ID |
| `email` | TEXT | User email |
| `storage_used` | INTEGER | Bytes currently stored |
| `storage_limit` | INTEGER | Max bytes allowed (default: 1 GB) |

### Files Table
| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER (PK) | File ID |
| `user_id` | INTEGER | Owner (references Users) |
| `filename` | TEXT | Original filename with extension |
| `filepath` | TEXT | Path on disk (Multer hash, no extension) |
| `size` | INTEGER | File size in bytes |
| `created_at` | DATETIME | Upload timestamp |

---

## Project Structure

```
dropbox-clone/
  server.js        Express server with all API routes
  index.html       Single-page frontend (inline CSS + JS)
  db.js            SQLite database setup and seeding
  package.json     Dependencies and start script
  uploads/         File storage directory (gitignored)
  database.sqlite  SQLite database file (gitignored)
```

---

## How to Run

```bash
npm install
npm start
# Open http://localhost:3000
```

---

## What I Learned

- **Multer** strips file extensions by default for security. The original filename must be stored separately in the database and reattached when serving downloads or previews.
- **Upload progress** requires `XMLHttpRequest` — the modern `fetch()` API still has no built-in support for tracking upload progress.
- **pdf.js** renders PDFs onto `<canvas>` elements. Cloning a canvas with `cloneNode()` does not copy pixel data — you have to manually `drawImage()` onto the clone.
- **Event delegation** is essential for dynamic lists. Attaching listeners to individual rows breaks every time the list re-renders; attaching one listener to the parent container works forever.
- **Content-Type matters.** A file saved without an extension needs the correct MIME type header set manually, or the browser won't know how to render it.
- **Storage accounting** is harder than it sounds. Every upload, delete, and error path must correctly update the user's usage counter, or the numbers drift.

---

## Future Improvements

These are out of scope for the current version but would be natural next steps:

- **Multi-user authentication** — replace the hardcoded `userId = 1` with real login/signup
- **Folder organization** — allow users to create folders and move files between them
- **File renaming** — edit filenames inline in the Recent Documents list
- **Server-side thumbnails** — generate smaller thumbnail images on upload to avoid loading full-size files for preview
- **Search** — filter the file list by filename
- **Soft delete / trash bin** — move files to trash instead of permanent deletion, with a 30-day auto-purge
