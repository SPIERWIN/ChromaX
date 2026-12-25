#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Compile a bundle adaptation of the pinned PR12 fixture into a disposable macOS .app.

Owned test application only. No install, launch, entitlements, vendor resources,
Razer access, hardware operations, system-security or account changes.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import stat
import subprocess
import tempfile

ASSEMBLY_SHA = "c3d99759611ad8e06e93a0d970cc7f4631c49eed37be4c055ba401cc3a402655"
HTML_SHA = "5850673fb81b631ad4d91b78a7f31a626c57561b06407bc44aa54dfb5e29d22c"
HOST_SHA = "e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f"
EXECUTABLE = "ChromaXFixture"
IDENTIFIER = "com.chromax.fixture.pr12"
HOST_REL = Path("Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness")
HOST_PINS = {
    "dispose-fixture.py": "9f6d705cbe97707c5ac92aa25adc7c50afed019265ec7ebeb273c87f8c604c16",
    "host/contract/contract.mjs": "14eb313fd9b9ee4e2733efc3434c99e6a05484d85f3758d9d0fd20484e2ce414",
    "host/domain/domain.mjs": "46cbe1a3467d91c55ef0fcfbb8f564f2e3c147848a6f88510760e3cdf587afdf",
    "host/domain/temp-slot.mjs": "34d4a657fb380e9b2857410d83284a65801f17fb190f5bee6f8aab2333e74b15",
    "host/runner.mjs": "93621f270ddf6316a4d55c44511a6c4f39943464cf94f62aa1167a6760313e54",
    "host/unified/middleware.mjs": "ca2e9f94e0d927b7cf99204a385df62edebbcc0c155e9ac56eec786890378b59",
    "host/vitrine/contract.mjs": "14eb313fd9b9ee4e2733efc3434c99e6a05484d85f3758d9d0fd20484e2ce414",
    "host/vitrine/integration.mjs": "6cae21a700080312189bb6ebe6bdd9c0527f9627cb8ec4d1e18f79edc62481d8",
    "host/vitrine/known-positions.json": "d5ceca4f20445d32032be6f7be1e2d5cec09f54715b83ff1f68099c64a5e906e",
    "host/vitrine/selector.mjs": "01f007969ad6e6eb338535e9d691bff9424d6d2daf7852ca64b7f0a0a686debd",
    "host/vitrine/showcase-durable.fixture.mjs": "9d781e60abbfd752919cbadb6425dbe23b854f64b6f62850e3e25c3a7ad44388",
    "host/vitrine/ui-host.mjs": "4a4d9705b95dbed202e6d29266ea9ecef2f6ed6c3e072a0e44886aab447fef6d",
    "main.swift": "e5f9b44c07e1db47a7e3f8ef73591c792067ad03a6867d155c4edf23bef0596f",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/dispose-fixture.py": "9f6d705cbe97707c5ac92aa25adc7c50afed019265ec7ebeb273c87f8c604c16",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/host/contract/contract.mjs": "14eb313fd9b9ee4e2733efc3434c99e6a05484d85f3758d9d0fd20484e2ce414",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/host/domain/domain.mjs": "46cbe1a3467d91c55ef0fcfbb8f564f2e3c147848a6f88510760e3cdf587afdf",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/host/domain/temp-slot.mjs": "6e8f99a0628397d529dba9e796a092332089bd0f2f08f328b41316f1da30806c",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/host/unified/middleware.mjs": "ca2e9f94e0d927b7cf99204a385df62edebbcc0c155e9ac56eec786890378b59",
    "package/Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness/runtime-durable.mjs": "a8fc03ccc2e3d36a85222dee486a5270ff9fde9ff96763539ab774e9a356f623",
    "package/Native/Experiments/InputConfigurator/durable-fixture-108/adapter.mjs": "0c234ff5e3e7ba03f87c9ceebcfbc0dc4d11eee076f245c50e02ac095de8d70a",
    "package/Native/Experiments/InputConfigurator/durable-fixture-108/intent-session.mjs": "2db3156564a45fedf6129085738dbab55968acb69ae53a1c0f392357bb9ad4de",
    "package/Native/Experiments/InputConfigurator/durable-fixture-108/repository.py": "cd65fa3daef099bb0cbeee81543789b45fa69f2b319a92ea6096de5243c4c954",
    "package/chromax-package.json": "9133e170d93daab333180b869e4896a10211f9914c47fad242c23f4e90ec8ecf",
    "package/entry.mjs": "c03a6fa901377f29201efe6840c8aab6db4bbc8d9421e89b2f4fa3c92603dc1c",
    "package-host.mjs": "1b1aa6da19dadfc0bbc624459ac0b72ee14b51d7a4f8e827058dc08d59b51b3c",
    "renderer.js": "30b4c0265fd9b395000fe303fc325020bacd1908d4907ebfe9bc53e710b45983",
    "runtime-durable.mjs": "a8fc03ccc2e3d36a85222dee486a5270ff9fde9ff96763539ab774e9a356f623",
    "startup.mjs": "f23b61c1f9f6dd7701dd48b4d7ab9330a8ea2b3593d9a8c6ec287fb04ad3f971"
}
SIBLING_PINS = {
    "CX041-observation/durable-cycle.mjs":"88ab41a12c015c183810be765e8099a1cf22ae9f6ec20a18683b5c8856c2be24",
    "CX041-observation/fixture-source.mjs":"7b0a4f4dc83bfbd7e497ed10fd7842c1ad8b104e5c97fc36dd27d7ba983c4a16",
    "CX041-observation/port542.mjs":"2ec2515c92e8d3baaa17b8d1671edbe05374605dba127e2d1257c9eda33a2b42",
    "CX041-observation/product-adapter.mjs":"9fe988665c91b6558baf4a1d2ae877a51ed49f5776ada60369f491a677133413",
    "CX041-observation/select.mjs":"f1a62887309c3447ee7f7f20997c1fd64f00ae081723240ffc236ae8f214d019",
    "durable-fixture-108/adapter.mjs":"0c234ff5e3e7ba03f87c9ceebcfbc0dc4d11eee076f245c50e02ac095de8d70a",
    "durable-fixture-108/intent-session.mjs":"2db3156564a45fedf6129085738dbab55968acb69ae53a1c0f392357bb9ad4de",
    "durable-fixture-108/repository.py":"cd65fa3daef099bb0cbeee81543789b45fa69f2b319a92ea6096de5243c4c954",
    "serial_probe.mjs":"bead11fa020fc62d7fc7cd8c15bd2f6f5d53096a5e46d0f105cd640a24058ac8",
}
INFO = {
    "CFBundleInfoDictionaryVersion": "6.0",
    "CFBundleDevelopmentRegion": "fr",
    "CFBundleIdentifier": IDENTIFIER,
    "CFBundleExecutable": EXECUTABLE,
    "CFBundleName": "ChromaX Fixture",
    "CFBundleDisplayName": "ChromaX Fixture",
    "CFBundlePackageType": "APPL",
    "CFBundleVersion": "1",
    "CFBundleShortVersionString": "0.1.0",
    "NSHighResolutionCapable": True,
}
ENV = {"PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
       "LC_ALL": "C", "PYTHONDONTWRITEBYTECODE": "1"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


# Descriptor-relative opens keep every checked path anchored to the exact root.
# We preflight every expected entry and reject unexpected entries before any
# data file is opened. Root and nested directory links are never followed.
DIR_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
FILE_FLAGS = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
MAX_FILE = 512 * 1024
MAX_TOTAL = 4 * 1024 * 1024


def _layout(expected):
    tree = {"": set()}
    for name in expected:
        path = Path(name)
        if not name or path.is_absolute() or ".." in path.parts or path.as_posix() != name:
            raise ValueError("INVENTORY_PATH")
        parent = ""
        for index, component in enumerate(path.parts):
            tree.setdefault(parent,set()).add(component)
            child = f"{parent}/{component}" if parent else component
            if index != len(path.parts)-1:
                tree.setdefault(child,set())
            parent = child
    if set(expected) & tree.keys():
        raise ValueError("INVENTORY_PATH_COLLISION")
    return tree


def _mark(st):
    # Exclude access time: reading a validated file can change atime.
    return (st.st_dev,st.st_ino,st.st_mode,st.st_nlink,st.st_uid,
            st.st_size,st.st_mtime_ns,st.st_ctime_ns)


def _open_root(root):
    st = root.lstat()
    if not stat.S_ISDIR(st.st_mode):
        raise ValueError("RESOURCE_ROOT_NOT_DIRECTORY")
    fd = os.open(root,DIR_FLAGS)
    if _mark(os.fstat(fd)) != _mark(st):
        os.close(fd)
        raise ValueError("RESOURCE_ROOT_CHANGED")
    return fd,_mark(st)


def _open_dir(parentfd,name,want):
    fd = os.open(name,DIR_FLAGS,dir_fd=parentfd)
    if _mark(os.fstat(fd)) != want:
        os.close(fd)
        raise ValueError("RESOURCE_DIRECTORY_CHANGED")
    return fd


def _scan(rootfd,tree,expected,exact):
    directories = {"": _mark(os.fstat(rootfd))}
    files = {}
    def walk(fd,prefix):
        names = tree[prefix]
        # The subset use is limited to explicitly-pinned sibling sources in
        # the assembler's existing tree. No unselected paths are inspected.
        if exact and set(os.listdir(fd)) != names:
            raise ValueError("UNEXPECTED_RESOURCE_SET")
        for name in sorted(names):
            relative = f"{prefix}/{name}" if prefix else name
            st = os.stat(name,dir_fd=fd,follow_symlinks=False)
            if stat.S_ISLNK(st.st_mode):
                raise ValueError("RESOURCE_LINK")
            if relative in tree:
                if not stat.S_ISDIR(st.st_mode):
                    raise ValueError("RESOURCE_NOT_DIRECTORY")
                directories[relative] = _mark(st)
                child = _open_dir(fd,name,directories[relative])
                try:
                    walk(child,relative)
                finally:
                    os.close(child)
            else:
                if relative not in expected:
                    raise ValueError("UNEXPECTED_RESOURCE_SET")
                if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
                    raise ValueError("RESOURCE_NOT_PRIVATE_REGULAR")
                if st.st_size > MAX_FILE:
                    raise ValueError("RESOURCE_TOO_LARGE")
                files[relative] = _mark(st)
    walk(rootfd,"")
    if set(files) != set(expected) or set(directories) != set(tree):
        raise ValueError("UNEXPECTED_RESOURCE_SET")
    if sum(st[5] for st in files.values()) > MAX_TOTAL:
        raise ValueError("RESOURCE_TOO_LARGE")
    return directories,files


def read_tree(root,expected,*,exact=True):
    """Return only verified bytes after the entire inventory preflight."""
    tree = _layout(expected)
    rootfd,root_mark = _open_root(root)
    try:
        directories,files = _scan(rootfd,tree,expected,exact)
        data = {}
        for relative in sorted(expected):
            parts = Path(relative).parts
            fd = os.dup(rootfd)
            try:
                prefix = ""
                for name in parts[:-1]:
                    prefix = f"{prefix}/{name}" if prefix else name
                    child = _open_dir(fd,name,directories[prefix])
                    os.close(fd)
                    fd = child
                rawfd = os.open(parts[-1],FILE_FLAGS,dir_fd=fd)
                try:
                    if _mark(os.fstat(rawfd)) != files[relative]:
                        raise ValueError("RESOURCE_CHANGED_BEFORE_READ")
                    with os.fdopen(rawfd,"rb",closefd=False) as stream:
                        raw = stream.read(MAX_FILE+1)
                    if _mark(os.fstat(rawfd)) != files[relative] or len(raw) != files[relative][5]:
                        raise ValueError("RESOURCE_CHANGED_DURING_READ")
                finally:
                    os.close(rawfd)
                if digest(raw) != expected[relative]:
                    raise ValueError("RESOURCE_PIN_MISMATCH")
                data[relative] = raw
            finally:
                os.close(fd)
        if _scan(rootfd,tree,expected,exact) != (directories,files) or _mark(root.lstat()) != root_mark:
            raise ValueError("RESOURCE_CHANGED_AFTER_READ")
        return data
    finally:
        os.close(rootfd)


def host_expected():
    if len(HOST_PINS) != 28 or digest(json.dumps(HOST_PINS,sort_keys=True).encode()) != ASSEMBLY_SHA:
        raise ValueError("ASSEMBLY_PIN_INVENTORY_MISMATCH")
    return {**HOST_PINS,"Harness.html":HTML_SHA}


def snapshot(host):
    read_tree(host,host_expected())
    return dict(HOST_PINS)


def resource_expected(before):
    if before != HOST_PINS:
        raise ValueError("ASSEMBLY_PIN_INVENTORY_MISMATCH")
    expected = {str(HOST_REL/name):sha for name,sha in host_expected().items()}
    expected.update({str(HOST_REL.parent.parent/name):sha for name,sha in SIBLING_PINS.items()})
    return expected


def write_verified_tree(root,data,expected):
    """Create an absent directory from verified bytes; no read/copy of source paths."""
    tree = _layout(expected)
    if set(data) != set(expected) or any(not isinstance(raw,bytes) or digest(raw) != expected[name]
                                         for name,raw in data.items()):
        raise ValueError("WRITE_INVENTORY_OR_PIN_MISMATCH")
    # mkdir is exclusive; neither a preexisting directory nor a symlink is used.
    root.mkdir(mode=0o700)
    fd,_ = _open_root(root)
    try:
        def walk(parentfd,prefix):
            for name in sorted(tree[prefix]):
                relative = f"{prefix}/{name}" if prefix else name
                if relative in tree:
                    os.mkdir(name,mode=0o700,dir_fd=parentfd)
                    child = os.open(name,DIR_FLAGS,dir_fd=parentfd)
                    try:
                        walk(child,relative)
                    finally:
                        os.close(child)
                else:
                    rawfd = os.open(name,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,
                                    0o600,dir_fd=parentfd)
                    with os.fdopen(rawfd,"wb") as stream:
                        stream.write(data[relative])
        walk(fd,"")
    finally:
        os.close(fd)
    read_tree(root,expected)


def bundle_host(original):
    if digest(original) != HOST_SHA:
        raise ValueError("HOST_PIN_MISMATCH")
    old = b'private let base=URL(fileURLWithPath:CommandLine.arguments[0]).resolvingSymlinksInPath().deletingLastPathComponent()'
    new = b'private let base:URL={guard Bundle.main.bundleIdentifier=="com.chromax.fixture.pr12",let root=Bundle.main.resourceURL else{fatalError("CHROMAX_FIXTURE_BUNDLE_REQUIRED")};return root.appendingPathComponent("Native/Experiments/InputConfigurator/dot-contract-wave/webkit-harness",isDirectory:true).resolvingSymlinksInPath()}()'
    if original.count(old) != 1:
        raise ValueError("HOST_BASE_ANCHOR_MISMATCH")
    return original.replace(old,new,1)


def siblings(host):
    read_tree(host.parent.parent,SIBLING_PINS,exact=False)
    return dict(SIBLING_PINS)


def verify_resources(resources,before):
    # The inventory is complete and validated BEFORE opening any data file.
    read_tree(resources,resource_expected(before))
    return resources/HOST_REL


def plist_bytes():
    return plistlib.dumps(INFO, fmt=plistlib.FMT_XML, sort_keys=True)


def check_output(host, bundle):
    # No overwrite or symlink, no use of /Applications, only owner's private
    # scratch parent with a deliberately named ChromaXFixture.app output.
    if bundle.name != "ChromaXFixture.app" or bundle.exists() or bundle.is_symlink():
        raise ValueError("FRESH_FIXTURE_BUNDLE_REQUIRED")
    if not bundle.parent.is_dir() or bundle.parent.is_symlink():
        raise ValueError("FRESH_FIXTURE_BUNDLE_PARENT_REQUIRED")
    parent = bundle.parent.resolve()
    tmp = Path("/tmp").resolve()
    if not parent.is_relative_to(tmp) or not parent.name.startswith("chromax-pr12-gui-mac."):
        raise ValueError("PRIVATE_TEST_PARENT_REQUIRED")
    info = parent.lstat()
    if info.st_uid != os.geteuid() or info.st_mode & 0o077:
        raise ValueError("PRIVATE_TEST_PARENT_REQUIRED")
    if bundle.resolve().is_relative_to(host.resolve()) or host.resolve().is_relative_to(bundle.resolve()):
        raise ValueError("ASSEMBLY_AND_BUNDLE_MUST_BE_DISTINCT")


def run(args, env=None):
    result = subprocess.run([str(x) for x in args], env=env or ENV,
                            text=True, capture_output=True, timeout=120)
    if result.returncode:
        raise RuntimeError(result.stdout + result.stderr)
    return result.stdout


def build(host, bundle):
    check_output(host, bundle)
    host_files = read_tree(host,host_expected())
    sibling_files = read_tree(host.parent.parent,SIBLING_PINS,exact=False)
    before = dict(HOST_PINS)
    data = {str(HOST_REL/name):raw for name,raw in host_files.items()}
    data.update({str(HOST_REL.parent.parent/name):raw for name,raw in sibling_files.items()})
    bundle.mkdir(mode=0o700)
    contents = bundle / "Contents"
    contents.mkdir()
    macos = contents / "MacOS"
    macos.mkdir()
    resources = contents / "Resources"
    # Standard bundle layout: arbitrary source/asset files are signed resources,
    # not nested executables. Only our own compiled binary belongs in MacOS.
    # Use the validated in-memory bytes only; no second source-path copy.
    write_verified_tree(resources,data,resource_expected(before))
    verify_resources(resources,before)
    info = contents / "Info.plist"
    with info.open("xb") as stream:
        stream.write(plist_bytes())
    if plistlib.loads(info.read_bytes()) != INFO:
        raise ValueError("INFO_PLIST_MISMATCH")
    run(["/usr/bin/plutil", "-lint", info])
    with tempfile.TemporaryDirectory(prefix="chromax-swift-cache-", dir=bundle.parent) as cache:
        env = {**ENV, "HOME":cache, "TMPDIR":cache}
        source = Path(cache) / "main.swift"
        # Explicit single delta on an original Swift host: resolve the standard
        # Resources directory in this fixture bundle. No other Swift change.
        patched = bundle_host(host_files["main.swift"])
        with source.open("xb") as stream:
            stream.write(patched)
        run(["/usr/bin/swiftc", "-module-cache-path", cache,
             "-o", macos / EXECUTABLE, source,
             "-framework", "AppKit", "-framework", "WebKit"], env=env)
    binary = macos / EXECUTABLE
    if not binary.is_file() or binary.is_symlink() or not os.access(binary, os.X_OK):
        raise ValueError("FIXTURE_BINARY_MISSING")
    # Own disposable bundle only. Ad hoc code signature, no identity,
    # no entitlements, no hardened-runtime or security configuration changes.
    run(["/usr/bin/codesign", "--force", "--sign", "-", bundle])
    run(["/usr/bin/codesign", "--verify", "--strict", "--deep", bundle])
    if snapshot(host) != before or siblings(host) != SIBLING_PINS:
        raise ValueError("INPUT_ASSEMBLY_CHANGED")
    # All source and generated-page copies must stay identical; allow only
    # the linked binary and signature's CodeResources outside the copy.
    verify_resources(resources,before)
    if list(macos.iterdir()) != [binary]:
        raise ValueError("BUNDLE_COPY_CHANGED")
    return {"verdict":"BUNDLE_COMPILED_SIGNED_FIXTURE_ONLY",
            "identifier":IDENTIFIER,"sourceCount":len(before),"siblingCount":len(SIBLING_PINS),
            "assemblySHA256":ASSEMBLY_SHA,"htmlSHA256":HTML_SHA,
            "infoSHA256":digest(info.read_bytes()),"binarySHA256":digest(binary.read_bytes()),
            "hostBaseSHA256":HOST_SHA,"bundleHostSHA256":digest(patched),
            "nativeWindowRun":False,"goal1":False,"goal2":False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("host",type=Path)
    parser.add_argument("bundle",type=Path)
    args = parser.parse_args()
    print(json.dumps(build(args.host,args.bundle),sort_keys=True))
