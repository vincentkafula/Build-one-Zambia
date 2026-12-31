import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applicantFields, safeFileType } from '../access.js';

test('applicants can send pictures and PDFs, and nothing a browser would run', () => {
  for (const ok of ['data:image/jpeg;base64,AA', 'data:image/png;base64,AA', 'data:application/pdf;base64,JVBERi', 'data:application/pdf;filename=a.pdf;base64,JVBERi'])
    assert.equal(applicantFields({ documents: { nrc: ok } }).documents.nrc, ok);
  for (const bad of ['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html;base64,AA', 'data:image/svg+xml;base64,AA', 'DATA:text/html,x', 'data:,x', 'vbscript:x', 'blob:https://x/y'])
    assert.throws(() => applicantFields({ documents: { deep: [{ nrc: bad }] } }), /photo/, bad);
  assert.equal(applicantFields({ message: 'Data: I like JavaScript' }).message, 'Data: I like JavaScript');
});

test('stored files are never served as web pages', () => {
  assert.equal(safeFileType('data:image/png;base64'), 'image/png');
  assert.equal(safeFileType('data:application/pdf;base64'), 'application/pdf');
  for (const bad of ['data:text/html;base64', 'data:image/svg+xml;base64', 'data:application/xhtml+xml', '', undefined]) assert.equal(safeFileType(bad), 'application/octet-stream');
});
