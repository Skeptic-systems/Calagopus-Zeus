/**
 * Packs every extension into a file that can be uploaded in the panel under Admin > Extensions.
 *
 *   node scripts/pack.mjs        ->  dist/dev_skeptic_zeusember.c7s.zip, dist/dev_skeptic_zeusai.c7s.zip, ...
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { filesOf, packages, root } from './packages.mjs';

const dist = path.join(root, 'dist');

// A fixed date, so the same source always gives the same file. 1980-01-01 is the zero of the format.
const DATE = 0x21;
const UTF8 = 0x800;

/** `entries` has the path in the archive and the content, `null` for a folder. */
function zip(entries) {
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

  return Buffer.concat([...files, index, end]);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
for (const extension of packages) {
  const files = new Map();
  // The licenses want to be passed on together with the work.
  for (const name of ['LICENSE', 'THIRD_PARTY.md']) files.set(name, fs.readFileSync(path.join(root, name)));
  for (const [name, content] of await filesOf(extension)) {
    files.set(/^(Metadata|frontend|migrations)/.test(name) ? name : `backend/${name}`, content);
  }

  // The panel looks for the folders as well, and each one has to come before what is in it.
  const entries = new Map();
  for (const [name, content] of files) {
    const parts = name.split('/');
    for (let depth = 1; depth < parts.length; depth++) entries.set(`${parts.slice(0, depth).join('/')}/`, null);
    entries.set(name, content);
  }

  const output = path.join(dist, `${extension.id}.c7s.zip`);
  fs.writeFileSync(output, zip([...entries]));
  console.log(`${output} (${entries.size} entries, ${Math.round(fs.statSync(output).size / 1024)} KiB)`);
}
