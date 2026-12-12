// Gera tests/fixtures/audio/a2-110hz.wav: seno de 110 Hz (A2, corda 5 solta), 2 s, 48 kHz, mono,
// PCM 16 bit. Usado como microfone falso do Chrome nos e2e do afinador. Node puro, sem dependências.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const SECONDS = 2;
const FREQ = 110;
const n = RATE * SECONDS;

const data = Buffer.alloc(n * 2);
for (let i = 0; i < n; i++) {
  const v = Math.round(Math.sin((2 * Math.PI * FREQ * i) / RATE) * 0.5 * 32767);
  data.writeInt16LE(v, i * 2);
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16); // tamanho do bloco fmt
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(1, 22); // mono
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28); // bytes por segundo
header.writeUInt16LE(2, 32); // bytes por quadro
header.writeUInt16LE(16, 34); // bits por amostra
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../tests/fixtures/audio/a2-110hz.wav');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([header, data]));
console.log(`escrito ${out} (${header.length + data.length} bytes)`);
