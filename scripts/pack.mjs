/**
 * Packs the extension into the file that is uploaded in the panel under Admin > Extensions.
 *
 *   node scripts/pack.mjs        ->  dist/dev_skeptic_zeus.c7s.zip
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'extension');
const output = path.join(root, 'dist', 'dev_skeptic_zeus.c7s.zip');
const SKIP = new Set(['node_modules', 'tsconfig.json', 'target', 'dist']);

/** Path in the archive and its content, `null` for a directory. The panel looks for both. */
const entries = [['Metadata.toml', fs.readFileSync(path.join(source, 'Metadata.toml'))]];
const add = (from, to) => {
  if (fs.statSync(from).isFile()) {
    entries.push([to, fs.readFileSync(from)]);
    return;
  }
  entries.push([`${to}/`, null]);
  for (const name of fs.readdirSync(from).sort()) {
    if (!SKIP.has(name)) add(path.join(from, name), `${to}/${name}`);
  }
};
// The licenses want to be passed on together with the work.
for (const name of ['LICENSE', 'THIRD_PARTY.md']) add(path.join(root, name), name);
entries.push(['backend/', null]);
add(path.join(source, 'Cargo.toml'), 'backend/Cargo.toml');
add(path.join(source, 'build.rs'), 'backend/build.rs');
add(path.join(source, 'src'), 'backend/src');
add(path.join(source, 'frontend'), 'frontend');
add(path.join(source, 'migrations'), 'migrations');

// A fixed date, so the same source always gives the same file. 1980-01-01 is the zero of the format.
const DATE = 0x21;
const UTF8 = 0x800;
const files = [];
const directory = [];
let offset = 0;

for (const [name, content] of entries) {
  const nameBytes = Buffer.from(name);
  const data = content ?? Buffer.alloc(0);
  const packed = content ? zlib.deflateRawSync(data, { level: 9 }) : data;

  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0);
  common.writeUInt16LE(UTF8, 2);
  common.writeUInt16LE(content ? 8 : 0, 4);
  common.writeUInt16LE(0, 6);
  common.writeUInt16LE(DATE, 8);
  common.writeUInt32LE(zlib.crc32(data), 10);
  common.writeUInt32LE(packed.length, 14);
  common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(nameBytes.length, 22);

  files.push(Buffer.from([0x50, 0x4b, 3, 4]), common, nameBytes, packed);

  const rest = Buffer.alloc(14);
  // Unix mode in the upper half, 0x10 marks a directory for Windows.
  rest.writeUInt32LE((content ? 0o100644 << 16 : (0o040755 << 16) | 0x10) >>> 0, 6);
  rest.writeUInt32LE(offset, 10);
  // Version made by: 3 is Unix, version 2.0.
  directory.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 3]), common, rest, nameBytes);
  offset += 4 + common.length + nameBytes.length + packed.length;
}

const index = Buffer.concat(directory);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(index.length, 12);
end.writeUInt32LE(offset, 16);

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.concat([...files, index, end]));
console.log(`${output} (${entries.length} entries, ${Math.round(fs.statSync(output).size / 1024)} KiB)`);
