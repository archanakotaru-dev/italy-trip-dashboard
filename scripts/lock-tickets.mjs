// Encrypts the private ticket file (booking refs, barcodes, confirmation numbers) into
// data/tickets-locked.json so it can sit on the public site. Only someone with the
// passphrase can read it; the browser decrypts it with the same Web Crypto settings.
//
// Usage (keep the plaintext file OUTSIDE this repo):
//   TICKETS_PASSPHRASE='…' node scripts/lock-tickets.mjs ../tickets-private/tickets.json

import { readFile, writeFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';

const ITERATIONS = 600000;
const plaintextPath = process.argv[2];
const passphrase = process.env.TICKETS_PASSPHRASE;

if (!plaintextPath || !passphrase) {
  console.error('Usage: TICKETS_PASSPHRASE=… node scripts/lock-tickets.mjs <path/to/tickets.json>');
  process.exit(1);
}

const { subtle } = webcrypto;
const plaintext = await readFile(plaintextPath);
JSON.parse(plaintext); // fail early on a malformed file rather than shipping garbage

const salt = webcrypto.getRandomValues(new Uint8Array(16));
const iv = webcrypto.getRandomValues(new Uint8Array(12));
const baseKey = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey(
  { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
  baseKey,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt'],
);
const ciphertext = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));

const toBase64 = (bytes) => Buffer.from(bytes).toString('base64');
const locked = { version: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(ciphertext) };
await writeFile(new URL('../data/tickets-locked.json', import.meta.url), `${JSON.stringify(locked)}\n`);
console.log(`Locked ${plaintext.length} bytes into data/tickets-locked.json`);
