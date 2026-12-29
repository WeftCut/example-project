#!/usr/bin/env python3
"""Checks a pack made by pack-wcpk.mjs against the folder it came from, with a
ZIP reader of its own: the manifest is the first entry, every entry is stored,
every CRC holds, and each listed file has the folder's exact bytes.

usage: python3 tools/verify-wcpk.py <project-dir> <pack.wcpk>
"""
import hashlib, json, sys, zipfile
from pathlib import Path

folder, pack = Path(sys.argv[1]), sys.argv[2]
z = zipfile.ZipFile(pack)
infos = z.infolist()
assert infos[0].filename == 'weftcut-pack.json', 'the manifest is not the first entry'
assert all(i.compress_type == zipfile.ZIP_STORED for i in infos), 'an entry is compressed'
assert z.testzip() is None, 'an entry fails its CRC'
manifest = json.loads(z.read('weftcut-pack.json'))
listed = [f['path'] for f in manifest['files']]
entries = [i.filename for i in infos[1:]]
assert listed == entries, 'the entries are not the files the manifest lists'
for f in manifest['files']:
    data = z.read(f['path'])
    assert len(data) == f['size'], f"{f['path']}: size differs from the manifest"
    on_disk = (folder / f['path']).read_bytes()
    assert hashlib.sha256(data).digest() == hashlib.sha256(on_disk).digest(), f"{f['path']}: bytes differ from the folder"
print(f"{pack}: {len(listed)} files match {folder}")
