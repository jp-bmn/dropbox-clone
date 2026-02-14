const express = require('express');
const multer = require('multer');
const mime = require('mime-types');
const fs = require('fs');
const path = require('path');
const db = require('./db');

const app = express();
app.use(express.json());

// Serve the index.html file at the root URL
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Configure Storage (Save files to 'uploads' folder)
const upload = multer({ dest: 'uploads/' });

// --- UPLOAD FILE ---
app.post('/upload', upload.single('file'), (req, res) => {
    const userId = 1;
    const file = req.file;

    if (!file) return res.status(400).json({ error: "No file uploaded." });

    db.get("SELECT storage_used, storage_limit FROM users WHERE id = ?", [userId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        if (row.storage_used + file.size > row.storage_limit) {
            fs.unlinkSync(file.path);
            return res.status(403).json({ error: "Storage limit exceeded." });
        }

        db.run("INSERT INTO files (user_id, filename, filepath, size) VALUES (?, ?, ?, ?)",
            [userId, file.originalname, file.path, file.size],
            function(err) {
                if (err) return res.status(500).json({ error: err.message });

                db.run("UPDATE users SET storage_used = storage_used + ? WHERE id = ?", [file.size, userId]);

                res.json({ message: "Upload success", fileId: this.lastID });
            }
        );
    });
});

// --- LIST FILES ---
app.get('/files', (req, res) => {
    db.all("SELECT id, filename, size, created_at FROM files WHERE user_id = 1 ORDER BY created_at DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// --- DOWNLOAD FILE ---
app.get('/download/:id', (req, res) => {
    db.get("SELECT filepath, filename FROM files WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "File not found." });
        res.download(path.resolve(row.filepath), row.filename);
    });
});

// --- PREVIEW FILE ---
app.get('/preview/:id', (req, res) => {
    db.get("SELECT filepath, filename FROM files WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "File not found." });

        const mimeType = mime.lookup(row.filename) || 'application/octet-stream';

        const previewable = [
            'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'image/webp',
            'application/pdf'
        ];

        if (!previewable.includes(mimeType)) {
            return res.status(415).json({ error: "Preview not available for this file type." });
        }

        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Disposition', 'inline');
        fs.createReadStream(path.resolve(row.filepath)).pipe(res);
    });
});

// --- DELETE FILE ---
app.delete('/files/:id', (req, res) => {
    const userId = 1;

    db.get("SELECT id, filepath, size FROM files WHERE id = ? AND user_id = ?", [req.params.id, userId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "File not found." });

        // Delete physical file
        try {
            const resolvedPath = path.resolve(row.filepath);
            if (fs.existsSync(resolvedPath)) {
                fs.unlinkSync(resolvedPath);
            }
        } catch (fsErr) {
            console.error("Failed to delete physical file:", fsErr.message);
        }

        // Delete DB record and update storage
        db.run("DELETE FROM files WHERE id = ?", [row.id], function(err) {
            if (err) return res.status(500).json({ error: err.message });

            db.run("UPDATE users SET storage_used = MAX(0, storage_used - ?) WHERE id = ?", [row.size, userId]);

            res.json({ message: "File deleted successfully." });
        });
    });
});

// Start Server
app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});