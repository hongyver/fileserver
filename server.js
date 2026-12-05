const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const https = require('https');
const http = require('http');

const app = express();
const PORT = 3090;

// Ensure files directory exists
const filesDir = path.join(__dirname, 'files');
if (!fs.existsSync(filesDir)) {
  fs.mkdirSync(filesDir, { recursive: true });
}

// Generate unique filename
function generateUniqueFilename(originalName) {
  const ext = path.extname(originalName);
  const uniqueId = crypto.randomUUID();
  return `${uniqueId}${ext}`;
}

// Get filename from URL
function getFilenameFromUrl(url) {
  const urlPath = new URL(url).pathname;
  const filename = path.basename(urlPath);
  return filename || 'downloaded_file';
}

// Download file from URL
function downloadFromUrl(url) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;

    protocol.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        // Handle redirects
        return downloadFromUrl(response.headers.location).then(resolve).catch(reject);
      }

      if (response.statusCode !== 200) {
        return reject(new Error(`Failed to download: ${response.statusCode}`));
      }

      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    }).on('error', reject);
  });
}

// Detect MIME type from buffer magic bytes
function detectMimeType(buffer) {
  if (buffer.length < 4) return null;

  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
    return 'image/png';
  }
  // JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return 'image/jpeg';
  }
  // GIF
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif';
  }
  // BMP
  if (buffer[0] === 0x42 && buffer[1] === 0x4D) {
    return 'image/bmp';
  }
  // WEBP (RIFF....WEBP)
  if (buffer.length >= 12 &&
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
    return 'image/webp';
  }
  // PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }
  // ZIP
  if (buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return 'application/zip';
  }
  // GZIP
  if (buffer[0] === 0x1F && buffer[1] === 0x8B) {
    return 'application/gzip';
  }
  // TIFF (little-endian)
  if (buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2A && buffer[3] === 0x00) {
    return 'image/tiff';
  }
  // TIFF (big-endian)
  if (buffer[0] === 0x4D && buffer[1] === 0x4D && buffer[2] === 0x00 && buffer[3] === 0x2A) {
    return 'image/tiff';
  }
  // MP4/MOV (ftyp at offset 4)
  if (buffer.length >= 8 &&
    buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    return 'video/mp4';
  }
  // WAV (RIFF....WAVE)
  if (buffer.length >= 12 &&
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x41 && buffer[10] === 0x56 && buffer[11] === 0x45) {
    return 'audio/wav';
  }
  // MP3 (ID3 tag)
  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
    return 'audio/mpeg';
  }
  // MP3 (sync word)
  if (buffer[0] === 0xFF && (buffer[1] & 0xE0) === 0xE0) {
    return 'audio/mpeg';
  }
  // ICO
  if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01 && buffer[3] === 0x00) {
    return 'image/x-icon';
  }
  // SVG (text-based)
  const textStart = buffer.slice(0, Math.min(buffer.length, 256)).toString('utf8').trim();
  if (textStart.startsWith('<?xml') || textStart.startsWith('<svg')) {
    return 'image/svg+xml';
  }

  return null;
}

// Map MIME type to file extension
function getExtensionFromMimeType(mimeType) {
  const map = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/bmp': '.bmp',
    'image/tiff': '.tiff',
    'image/svg+xml': '.svg',
    'image/x-icon': '.ico',
    'application/pdf': '.pdf',
    'application/zip': '.zip',
    'application/gzip': '.gz',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'text/plain': '.txt',
    'text/html': '.html',
    'text/css': '.css',
    'text/javascript': '.js',
    'application/json': '.json',
    'application/xml': '.xml',
  };
  return map[mimeType] || '.bin';
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, filesDir);
  },
  filename: (req, file, cb) => {
    const uniqueFilename = generateUniqueFilename(file.originalname);
    req.savedFilename = uniqueFilename;
    req.originalFilename = file.originalname;
    cb(null, uniqueFilename);
  }
});

const upload = multer({ storage });

// Parse JSON body (limit increased for base64 uploads)
app.use(express.json({ limit: '100mb' }));

// POST /upload - Upload a file (binary or URL)
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    // Handle base64 upload
    if (req.body && req.body.base64) {
      let base64Data = req.body.base64;
      let mimeType = null;

      // Parse data URI format: data:image/png;base64,iVBOR...
      const dataUriMatch = base64Data.match(/^data:([^;]+);base64,(.+)$/s);
      if (dataUriMatch) {
        mimeType = dataUriMatch[1];
        base64Data = dataUriMatch[2];
      }

      const fileBuffer = Buffer.from(base64Data, 'base64');

      // Detect MIME type from magic bytes if not provided via data URI
      if (!mimeType) {
        mimeType = detectMimeType(fileBuffer) || 'application/octet-stream';
      }

      const ext = getExtensionFromMimeType(mimeType);
      const originalFilename = req.body.filename || `base64_upload${ext}`;
      const savedFilename = `${crypto.randomUUID()}${ext}`;
      const filepath = path.join(filesDir, savedFilename);

      fs.writeFileSync(filepath, fileBuffer);
      const stats = fs.statSync(filepath);

      return res.json({
        status_code: 200,
        success: true,
        message: 'File uploaded successfully',
        originalFilename: originalFilename,
        savedFilename: savedFilename,
        'content-type': mimeType,
        mime_type: mimeType,
        size: stats.size,
        downloadUrl: `http://hongyver.iptime.org:${PORT}/files/${savedFilename}`,
        viewUrl: `http://hongyver.iptime.org:${PORT}/view/${savedFilename}`,
        viewUrlWithHttps: `https://hongyver.iptime.org:3091/view/${savedFilename}`
      });
    }

    // Handle URL upload
    if (req.body && req.body.url) {
      const url = req.body.url;
      const originalFilename = getFilenameFromUrl(url);
      const savedFilename = generateUniqueFilename(originalFilename);
      const filepath = path.join(filesDir, savedFilename);

      const fileBuffer = await downloadFromUrl(url);
      fs.writeFileSync(filepath, fileBuffer);

      const stats = fs.statSync(filepath);

      return res.json({
        success: true,
        message: 'File uploaded successfully',
        originalFilename: originalFilename,
        savedFilename: savedFilename,
        size: stats.size,
        downloadUrl: `http://hongyver.iptime.org:${PORT}/files/${savedFilename}`,
        downloadUrlWithHttps: `https://hongyver.iptime.org:3091/files/${savedFilename}`,
        viewUrl: `http://hongyver.iptime.org:${PORT}/view/${savedFilename}`,
        viewUrlWithHttps: `https://hongyver.iptime.org:3091/view/${savedFilename}`
      });
    }

    // Handle binary file upload
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file or URL provided' });
    }

    res.json({
      success: true,
      message: 'File uploaded successfully',
      originalFilename: req.originalFilename,
      savedFilename: req.savedFilename,
      size: req.file.size,
      downloadUrl: `http://hongyver.iptime.org:${PORT}/files/${req.savedFilename}`,
      downloadUrlWithHttps: `https://hongyver.iptime.org:3091/files/${req.savedFilename}`,
      viewUrl: `http://hongyver.iptime.org:${PORT}/view/${req.savedFilename}`,
      viewUrlWithHttps: `https://hongyver.iptime.org:3091/view/${req.savedFilename}`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /files/:filename - Download a file
app.get('/files/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(filesDir, filename);

  // Prevent directory traversal
  if (!filepath.startsWith(filesDir)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.download(filepath);
});

// GET /view/:filename - View a file inline (no download)
app.get('/view/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(filesDir, filename);

  // Prevent directory traversal
  if (!filepath.startsWith(filesDir)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.sendFile(filepath);
});

app.listen(PORT, () => {
  console.log(`File server running on port ${PORT}`);
});
