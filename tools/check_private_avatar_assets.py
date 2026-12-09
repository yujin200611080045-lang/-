#!/usr/bin/env python3
"""Preflight proposed Git changes for protected character asset leakage.
Run before publication with the actual upstream base: python tools/check_private_avatar_assets.py origin/main HEAD
This is a guardrail, not proof of licensing or detection of arbitrary obfuscation.
"""
import hashlib
import json
import struct
import subprocess
import sys
from pathlib import PurePosixPath

MOCHI = "47c1868bb9ed8e1dcea777433b601d78d084b03e8bd019a21d03ca018219753e"
PIG = "b62373360ea9995cf57c71c3db06d65a569499051c531b4efe13c7dab39409c4"
HAIR = "5da2c52f4f025f931b68ae5e58b2b389b97a9c3b17c5b080c99d6c7bcb859057"
def git(*args):
    return subprocess.check_output(["git", *args])
def violation(path, data):
    p = PurePosixPath(path.lower())
    if p.suffix in {".vrm", ".vroid"} or {"private-avatar-assets", "restricted-avatar-assets"} & set(p.parts):
        return "restricted source or private path"
    if hashlib.sha256(data).hexdigest() in {MOCHI, PIG, HAIR}:
        return "exact protected model bytes, regardless of filename"
    if data[:4] == b"glTF" and len(data) >= 20:
        size, kind = struct.unpack_from("<II", data, 12)
        if kind == 0x4E4F534A and 20 + size <= len(data):
            try:
                doc = json.loads(data[20:20 + size])
            except (UnicodeError, ValueError):
                return "unreadable GLB metadata"
            if {"VRM", "VRMC_vrm"} & set(doc.get("extensions", {})):
                return "VRM model embedded in GLB"
    if p.suffix == ".gltf":
        try:
            doc = json.loads(data)
        except (UnicodeError, ValueError):
            return "unreadable glTF metadata"
        if {"VRM", "VRMC_vrm"} & set(doc.get("extensions", {})):
            return "VRM model embedded in glTF"
    if b"version https://git-lfs.github.com/spec/v1" in data[:100] and MOCHI.encode() in data:
        return "protected model stored via Git LFS"
    return None

def main(base, tip):
    commits = git("rev-list", f"{base}..{tip}").decode().splitlines()
    failures = []
    checked = set()
    for commit in commits:
        # Check each new commit, not just the final tree: removed models otherwise
        # remain downloadable in Git history.
        paths = git("diff-tree", "--root", "-m", "-r", "--no-commit-id", "--name-only", "--diff-filter=ACMRT", "-z", commit).split(b"\0")
        for raw in filter(None, paths):
            path = raw.decode("utf-8", "surrogateescape")
            try:
                oid = git("rev-parse", f"{commit}:{path}").decode().strip()
            except subprocess.CalledProcessError:
                continue
            if (path, oid) in checked:
                continue
            checked.add((path, oid))
            if git("cat-file", "-t", oid).strip() != b"blob":
                continue
            reason = violation(path, git("cat-file", "blob", oid))
            if reason:
                failures.append(f"{commit[:8]} {path}: {reason}")
    if failures:
        print("BLOCKED:\n" + "\n".join(failures), file=sys.stderr)
        return 1
    print(f"PASS: {len(checked)} changed blobs in {len(commits)} commits; no detected protected VRM source.")
    return 0

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: check_private_avatar_assets.py BASE TIP")
    sys.exit(main(*sys.argv[1:]))
