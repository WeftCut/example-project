#!/usr/bin/env node
// Packs a project folder of this repository into a WeftCut project pack
// (.wcpk), the archive File > Open and the in-app example download unpack.
//
// The format belongs to WeftCut (ADR 0178, native/src/commands/project_pack.rs
// in WeftCut/WeftCut); this follows it:
//   - a ZIP whose entries are all stored, uncompressed;
//   - `weftcut-pack.json` as the first entry, listing every file with its size
//     and the modification time an unpack gives it back;
//   - only project.wcpr, the project content (Media/, Fonts/, Styles/, TASTE.md,
//     export.json, view.json, .gitignore) and the Motifs the project lists.
//
// Git keeps no modification times, so a file's time comes from what the
// project recorded of it (a pooled Media file's `file_mtime`), else from
// --mtime (the release commit's time), so a pack opens without WeftCut
// taking its media for changed files.
//
// usage: node tools/pack-wcpk.mjs <project-dir> <out.wcpk> --app-version <x.y.z> --mtime <unix-seconds>

import { closeSync, openSync, readFileSync, readdirSync, statSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'

const PROJECT_FILE = 'project.wcpr'
const MANIFEST_ENTRY = 'weftcut-pack.json'
const PACK_FORMAT = 1
const CONTENT = ['Media', 'Fonts', 'Styles', 'TASTE.md', 'export.json', 'view.json', '.gitignore']
const ZIP32_MAX = 0xffff_ffff

function args(argv) {
  const [dir, out, ...rest] = argv
  const opts = {}
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, '')] = rest[i + 1]
  if (!dir || !out || !opts['app-version'] || !opts.mtime) {
    console.error('usage: pack-wcpk.mjs <project-dir> <out.wcpk> --app-version <x.y.z> --mtime <unix-seconds>')
    process.exit(2)
  }
  return { dir, out, appVersion: opts['app-version'], mtimeMs: Number(opts.mtime) * 1000 }
}

/** Every file under `rel` (a file or a folder), sorted, as `/`-joined paths. */
function walk(dir, rel, out) {
  let st
  try { st = statSync(join(dir, rel)) } catch { return }
  if (st.isFile()) { out.push(rel); return }
  if (!st.isDirectory()) return
  for (const name of readdirSync(join(dir, rel)).sort()) walk(dir, `${rel}/${name}`, out)
}

/** The ZIP's DOS date and time (UTC, like the native packer); 1980-01-01 below its range. */
function dosTime(ms) {
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  if (y < 1980 || y > 2107) return { time: 0, date: (1 << 5) | 1 }
  return {
    time: (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1),
    date: ((y - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate(),
  }
}

function main() {
  const { dir, out, appVersion, mtimeMs } = args(process.argv.slice(2))
  const project = JSON.parse(readFileSync(join(dir, PROJECT_FILE), 'utf8'))
  const recorded = new Map()
  for (const m of Object.values(project.media_pool ?? {})) {
    if (typeof m?.path_rel === 'string' && Number.isFinite(m.file_mtime)) recorded.set(m.path_rel, m.file_mtime * 1000)
  }
  const paths = [PROJECT_FILE]
  for (const top of CONTENT) walk(dir, top, paths)
  for (const id of Object.keys(project.motifs ?? {}).sort()) {
    if (!id.startsWith('.')) walk(dir, `Motifs/${id}`, paths)
  }
  const files = paths.map((path) => ({
    path,
    size: statSync(join(dir, path)).size,
    mtime_ms: recorded.get(path) ?? mtimeMs,
  }))
  const manifest = { format: PACK_FORMAT, app_version: appVersion, schema_version: project.schema_version, files }

  const fd = openSync(out, 'w')
  let offset = 0
  const central = []
  const put = (buf) => { writeSync(fd, buf); offset += buf.length }
  const entry = (name, data, ms) => {
    if (data.length >= ZIP32_MAX) throw new Error(`${name}: entries of 4 GiB need ZIP64, which this script does not write`)
    const nameBuf = Buffer.from(name, 'utf8')
    const crc = crc32(data)
    const { time, date } = dosTime(ms)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4) // version needed
    local.writeUInt16LE(0x0800, 6) // UTF-8 names
    local.writeUInt16LE(0, 8) // stored
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(date, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    const at = offset
    put(local); put(nameBuf); put(data)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt16LE((3 << 8) | 20, 4) // made by: Unix, 2.0
    c.writeUInt16LE(20, 6)
    c.writeUInt16LE(0x0800, 8)
    c.writeUInt16LE(0, 10)
    c.writeUInt16LE(time, 12)
    c.writeUInt16LE(date, 14)
    c.writeUInt32LE(crc, 16)
    c.writeUInt32LE(data.length, 20)
    c.writeUInt32LE(data.length, 24)
    c.writeUInt16LE(nameBuf.length, 28)
    c.writeUInt32LE((0o100644 << 16) >>> 0, 38) // regular file, rw-r--r--
    c.writeUInt32LE(at, 42)
    central.push(Buffer.concat([c, nameBuf]))
  }
  entry(MANIFEST_ENTRY, Buffer.from(JSON.stringify(manifest, null, 2)), mtimeMs)
  for (const f of files) entry(f.path, readFileSync(join(dir, f.path)), f.mtime_ms)
  const cdStart = offset
  for (const c of central) put(c)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(central.length, 8)
  end.writeUInt16LE(central.length, 10)
  end.writeUInt32LE(offset - cdStart, 12)
  end.writeUInt32LE(cdStart, 16)
  put(end)
  closeSync(fd)
  console.log(`${out}: ${files.length} files, ${offset} bytes`)
}

main()
