# SPDX-License-Identifier: GPL-3.0-or-later
"""Dépôt de prévol POSIX. Seules les racines privées cx079-* de /tmp sont admises."""
import fcntl
import hashlib
import json
import os
import re
import stat
import sys
import uuid
from contextlib import contextmanager

STATE = "cx079.state"
MAX = 128 * 1024  # octets UTF-8 du document opaque
MAGIC = b"CX079/1 "
MARK = re.compile(r"([0-9a-f]{32}):(0|[1-9][0-9]{0,15}):([0-9a-f]{64})")
DIR = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW


def parts(mark):
    match = MARK.fullmatch(mark) if isinstance(mark, str) else None
    if not match or int(match[2]) > 2**53 - 1:
        raise ValueError("invalid-mark")
    return match[1], int(match[2])


def body(document):
    if not isinstance(document, str) or len(document) > MAX:
        raise ValueError("invalid-document")
    raw = document.encode("utf-8")
    if len(raw) > MAX:
        raise ValueError("invalid-document")
    return raw


def mark_for(generation, revision, raw):
    prefix = f"{generation}:{revision}:"
    return prefix + hashlib.sha256(MAGIC + prefix.encode("ascii") + raw).hexdigest()


def prepare(expected, document):
    revision = parts(expected)[1] + 1
    target = mark_for(uuid.uuid4().hex, revision, body(document))
    parts(target)  # même borne à la préparation et à la publication
    return {"expected": expected, "target": target, "document": document}


@contextmanager
def locked(root):
    # Ne pas résoudre ni ouvrir un chemin fourni avant de vérifier son parent.
    parent, name = os.path.split(root)
    if parent not in ("/tmp", os.path.realpath("/tmp")) or not re.fullmatch(r"cx079-[a-zA-Z0-9_-]+", name):
        raise ValueError("invalid-fixture-root")
    # HOME ne fournit jamais un chemin de stockage. Refuser aussi un HOME
    # de test qui serait lui-même sous /tmp (comparaison lexicale, sans l'ouvrir).
    home = os.environ.get("HOME")
    if home and os.path.isabs(home):
        home = os.path.normpath(home)
        for path in (os.path.join("/tmp", name), os.path.join(os.path.realpath("/tmp"), name)):
            if os.path.commonpath([home, path]) == home:
                raise ValueError("home-is-not-a-fixture-root")
    tmp = os.open(os.path.realpath("/tmp"), DIR)
    try:
        directory = os.open(name, DIR, dir_fd=tmp)
    finally:
        os.close(tmp)
    try:
        info = os.fstat(directory)
        if info.st_uid != os.geteuid() or info.st_mode & 0o077:
            raise ValueError("root-must-be-private")
        # L'inode du répertoire ne change pas quand on remplace STATE.
        fcntl.flock(directory, fcntl.LOCK_EX)
        yield directory
    finally:
        os.close(directory)


def read_at(directory):
    fd = os.open(STATE, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
    with os.fdopen(fd, "rb") as stream:
        st = os.fstat(fd)
        if (not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or st.st_uid != os.geteuid()
                or st.st_mode & 0o077 or st.st_size > MAX + 160):
            raise ValueError("invalid-state-file")
        header, sep, raw = stream.read(MAX + 161).partition(b"\n")
    if not sep or not header.startswith(MAGIC) or len(raw) > MAX:
        raise ValueError("invalid-state-record")
    mark = header[len(MAGIC):].decode("ascii")
    generation, revision = parts(mark)
    if mark != mark_for(generation, revision, raw):
        raise ValueError("invalid-fingerprint")
    return {"mark": mark, "document": raw.decode("utf-8")}


def read(root):
    with locked(root) as directory:
        snapshot = read_at(directory)
        os.fsync(directory)  # confirmer aussi une création dont l'acquittement a été perdu
        return snapshot


def write_record(directory, target, raw):
    pending = ".cx079-" + uuid.uuid4().hex
    fd = os.open(pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                 0o600, dir_fd=directory)
    renamed = False
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(MAGIC + target.encode("ascii") + b"\n" + raw)
            stream.flush()
            os.fsync(stream.fileno())
        try:
            os.replace(pending, STATE, src_dir_fd=directory, dst_dir_fd=directory)
            renamed = True
            os.fsync(directory)
        except OSError:
            return "reconcile"
        return "committed"
    finally:
        if not renamed:
            try:
                os.unlink(pending, dir_fd=directory)
            except FileNotFoundError:
                pass


def create(root):
    # Provisionnement explicite ; un ancien reçu ne peut pas recréer sa génération.
    with locked(root) as directory:
        if os.listdir(directory):
            raise ValueError("initialization-requires-empty-root")
        target = mark_for(uuid.uuid4().hex, 0, b"")
        return write_record(directory, target, b"")


def publish(root, expected, target, document):
    generation, revision = parts(target)
    raw = body(document)
    if revision != parts(expected)[1] + 1 or target != mark_for(generation, revision, raw):
        raise ValueError("invalid-proposal")
    with locked(root) as directory:
        if read_at(directory)["mark"] != expected:
            return "conflict"
        return write_record(directory, target, raw)


def reconcile(root, expected, target):
    # Après la fin de la tentative. N'écrit et ne rejoue aucun document.
    parts(expected)
    parts(target)
    try:
        observed = read(root)["mark"]
    except (OSError, ValueError):
        return "unknown"
    if observed == target:
        return "published"
    if observed == expected:
        return "not-published"
    return "diverged"  # publication suivie d'une autre écriture indécidable


def main():
    commands = {"create": create, "prepare": prepare, "read": read, "publish": publish, "reconcile": reconcile}
    command = commands[sys.argv[1]]
    try:
        result = command(**json.load(sys.stdin))
        print(json.dumps({"value": result}))
    except (OSError, ValueError, TypeError) as error:
        # Pas de chemin ni de contenu de profil dans la réponse.
        print(json.dumps({"error": error.__class__.__name__}))


if __name__ == "__main__":
    main()
