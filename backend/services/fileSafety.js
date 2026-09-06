const path = require('path');
const { Readable } = require('stream');
const NodeClam = require('clamscan');
let scanner;
const types = {
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'image/jpeg': ['.jpg', '.jpeg'], 'image/jpg': ['.jpg', '.jpeg'],
  'image/png': ['.png'], 'image/gif': ['.gif'], 'image/webp': ['.webp'],
};
function fail(message, statusCode = 400) { return Object.assign(new Error(message), { statusCode }); }
function validateFileContent(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b) || !b.length || b.length > 10 * 1024 * 1024) throw fail('Invalid file size');
  const mime = file.mimetype;
  if (!types[mime] || (file.originalname && !types[mime].includes(path.extname(file.originalname).toLowerCase()))) throw fail('File extension does not match its type');
  const starts = (hex) => b.subarray(0, hex.length / 2).equals(Buffer.from(hex, 'hex'));
  const valid = {
    'application/pdf': b.subarray(0, 5).toString() === '%PDF-' && b.subarray(-1024).includes(Buffer.from('%%EOF')),
    'application/msword': starts('d0cf11e0a1b11ae1') && b.includes(Buffer.from('WordDocument', 'utf16le')),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': starts('504b0304') && b.includes(Buffer.from('[Content_Types].xml')) && b.includes(Buffer.from('word/document.xml')) && b.includes(Buffer.from('504b0506', 'hex')),
    'image/jpeg': starts('ffd8ff') && b.subarray(-2).equals(Buffer.from('ffd9', 'hex')),
    'image/jpg': starts('ffd8ff') && b.subarray(-2).equals(Buffer.from('ffd9', 'hex')),
    'image/png': starts('89504e470d0a1a0a') && b.subarray(-12, -8).equals(Buffer.alloc(4)) && b.subarray(-8, -4).toString() === 'IEND',
    'image/gif': ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString()) && b[b.length - 1] === 0x3b,
    'image/webp': b.length >= 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' && b.readUInt32LE(4) === b.length - 8,
  }[mime];
  if (!valid) throw fail('File contents do not match the declared type');
}
async function scanBuffer(buffer) {
  try {
    scanner ||= new NodeClam().init({ clamdscan: { host: process.env.CLAMAV_HOST || 'localhost', port: Number(process.env.CLAMAV_PORT || 3310), timeout: Number(process.env.CLAMAV_TIMEOUT || 60000), localFallback: false }, preference: 'clamdscan' });
    const result = await (await scanner).scanStream(Readable.from(buffer));
    if (result?.isInfected === true) throw fail('Malware detected in file', 422);
    if (result?.isInfected !== false) throw fail('Malware scan was inconclusive', 503);
    return { status: 'clean', scannedAt: new Date() };
  } catch (error) {
    scanner = undefined;
    throw error.statusCode ? error : fail('Malware scanner is unavailable', 503);
  }
}
async function verifyUpload(req, res, next) {
  if (!req.file) return next();
  try {
    validateFileContent(req.file);
    const scan = await scanBuffer(req.file.buffer);
    req.file.scanStatus = scan.status;
    req.file.scannedAt = scan.scannedAt;
    next();
  } catch (error) { res.status(error.statusCode || 503).json({ success: false, message: error.message }); }
}
module.exports = { validateFileContent, scanBuffer, verifyUpload, resetScanner: () => { scanner = undefined; } };
