# SPDX-License-Identifier: GPL-3.0-or-later
"""Read-only ChromaX 647 witness preflight. No rendering, networking or API bridge."""
import argparse, hashlib, json, os, re, stat
from pathlib import PurePosixPath

LIMIT = 512 * 1024 * 1024
MAX_FILES = 3000
HEX = re.compile(r"[0-9a-f]{64}\Z")
NAME = re.compile(r"[A-Za-z0-9_.@+-]+(?:/[A-Za-z0-9_.@+-]+)*\Z")
class Refused(ValueError):
    pass
def require(condition, detail):
    if not condition:
        raise Refused(detail)
def digest(data):
    return hashlib.sha256(data).hexdigest()
def no_duplicates(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "duplicate JSON key")
        result[key] = value
    return result
def relative(name):
    require(isinstance(name, str) and NAME.fullmatch(name) is not None
            and all(part not in {".", ".."} for part in name.split("/")),
            "unsafe relative file path")
    return name
def validate(raw, independently_recorded_pin, read):
    require(isinstance(independently_recorded_pin, str)
            and HEX.fullmatch(independently_recorded_pin) is not None,
            "external SHA256 pin required")
    require(len(raw) <= 2*1024*1024 and digest(raw) == independently_recorded_pin,
            "inventory pin mismatch")
    doc = json.loads(raw, object_pairs_hook=no_duplicates)
    require(type(doc) is dict and set(doc) == {"schema", "product", "platform",
        "retrieval", "entry", "manifest", "files"}, "invalid inventory schema")
    require(doc["schema"] == "cx-mac-witness-1" and type(doc["product"]) is int and doc["product"] == 647
            and doc["platform"] == "mac" and doc["retrieval"] == "authorized-local-200",
            "wrong product/platform or acquisition refused/unverified")
    entry, manifest = relative(doc["entry"]), relative(doc["manifest"])
    require(entry.endswith(".html") and manifest.endswith(".json") and entry != manifest,
            "invalid entry or manifest path")
    files = doc["files"]
    require(type(files) is dict and 2 <= len(files) <= MAX_FILES
            and entry in files and manifest in files, "missing inventory assets")
    total, seen = 0, set()
    for name, record in files.items():
        relative(name)
        normalized = name.casefold()
        require(normalized not in seen, "ambiguous case-folded path")
        seen.add(normalized)
        require(type(record) is dict and set(record) == {"sha256", "size"}
                and type(record["size"]) is int and 0 < record["size"] <= LIMIT
                and isinstance(record["sha256"], str) and HEX.fullmatch(record["sha256"]),
                "invalid asset metadata")
        total += record["size"]
        require(total <= LIMIT, "corpus byte limit")
    for name, record in files.items():
        size, sha = read(name, record["size"])
        require(size == record["size"] and sha == record["sha256"], "asset mismatch")
    return {"state": "INVENTORY_VERIFIED_ONLY", "files": len(files), "bytes": total,
            "entry": entry, "manifest": manifest, "inventory_sha256": digest(raw),
            "render": "NOT_RUN", "appengine": "NOT_CONNECTED", "device": "NOT_OBSERVED"}

def open_directory(path):
    # Absolute, lexical path. No '..', no symlink component, no cwd-based fallback.
    require(isinstance(path, str) and path.startswith("/") and path != "/"
            and all(p not in {"", ".", ".."} for p in path.split("/")[1:]),
            "absolute canonical directory required")
    fd = os.open("/", os.O_RDONLY | os.O_DIRECTORY)
    try:
        for part in path.split("/")[1:]:
            nxt = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd)
            fd = nxt
        return fd
    except BaseException:
        os.close(fd)
        raise
def inspect_asset(root_fd, name, max_bytes):
    parts = relative(name).split("/")
    fd = os.dup(root_fd)
    try:
        for part in parts[:-1]:
            nxt = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd)
            fd = nxt
        leaf = parts[-1]
        def regular(s):
            return stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_size == max_bytes
        def key(s):
            return (s.st_dev, s.st_ino, s.st_mode, s.st_nlink, s.st_size,
                    s.st_mtime_ns, s.st_ctime_ns)
        expected = os.stat(leaf, dir_fd=fd, follow_symlinks=False)
        require(regular(expected), "not a single-link regular pinned asset")
        # This narrows but cannot eliminate the stat/open race on an adversarial directory.
        file_fd = os.open(leaf, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
        try:
            before = os.fstat(file_fd)
            require(regular(before) and key(expected) == key(before),
                    "asset changed before opening")
            h = hashlib.sha256()
            size = 0
            while True:
                chunk = os.read(file_fd, min(65536, max_bytes-size+1))
                if not chunk:
                    break
                size += len(chunk)
                require(size <= max_bytes, "asset grew")
                h.update(chunk)
            after = os.fstat(file_fd)
            require(regular(after) and key(before) == key(after), "asset changed while reading")
            return size, h.hexdigest()
        finally:
            os.close(file_fd)
    finally:
        os.close(fd)
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--inventory-sha256", required=True)
    args = parser.parse_args()
    try:
        raw = __import__("sys").stdin.buffer.read(2*1024*1024+1)
        fd = open_directory(args.root)
        try:
            result = validate(raw,args.inventory_sha256,lambda n,s:inspect_asset(fd,n,s))
        finally:
            os.close(fd)
    except (OSError, ValueError, TypeError) as err:
        print(json.dumps({"state":"REFUSED","reason":type(err).__name__,
                          "render":"NOT_RUN","appengine":"NOT_CONNECTED"}))
        return 1
    print(json.dumps(result))
    return 0
if __name__ == "__main__":
    raise SystemExit(main())
