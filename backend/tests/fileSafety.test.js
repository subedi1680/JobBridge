jest.mock('clamscan', () => jest.fn());
const NodeClam = require('clamscan');
const { validateFileContent, scanBuffer, resetScanner } = require('../services/fileSafety');
const pdf = { buffer: Buffer.from('%PDF-1.7\nhello\n%%EOF'), mimetype: 'application/pdf', originalname: 'cv.pdf' };
test('rejects renamed executables and MIME mismatches, accepts PDF bytes', () => {
  expect(() => validateFileContent(pdf)).not.toThrow();
  expect(() => validateFileContent({ ...pdf, buffer: Buffer.from('MZ executable') })).toThrow();
  expect(() => validateFileContent({ ...pdf, originalname: 'cv.png' })).toThrow();
});
test('scanner fails closed for unavailable, infected and indeterminate responses', async () => {
  for (const result of [{ isInfected: true }, { isInfected: null }, {}]) {
    resetScanner();
    NodeClam.mockImplementation(() => ({ init: async () => ({ scanStream: async () => result }) }));
    await expect(scanBuffer(pdf.buffer)).rejects.toThrow();
  }
  resetScanner();
  NodeClam.mockImplementation(() => ({ init: async () => { throw Error('offline'); } }));
  await expect(scanBuffer(pdf.buffer)).rejects.toMatchObject({ statusCode: 503 });
});
test('scanner accepts only explicit clean response', async () => {
  resetScanner();
  NodeClam.mockImplementation(() => ({ init: async () => ({ scanStream: async () => ({ isInfected: false }) }) }));
  await expect(scanBuffer(pdf.buffer)).resolves.toMatchObject({ status: 'clean' });
});
