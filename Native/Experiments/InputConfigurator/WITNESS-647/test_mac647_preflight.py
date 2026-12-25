# SPDX-License-Identifier: GPL-3.0-or-later

import copy, io, tempfile, unittest
from types import SimpleNamespace
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from mac647_preflight import *
def entry(data): return {"size":len(data),"sha256":digest(data)}
sample = {"index.html":b"<html>synthetic</html>","manifest.json":b'{}'}
base = {"schema":"cx-mac-witness-1","product":647,"platform":"mac","retrieval":"authorized-local-200","entry":"index.html","manifest":"manifest.json","files":{n:entry(b) for n,b in sample.items()}}
def encoded(d): return json.dumps(d).encode()
def fixture_read(n,s): return len(sample[n]),digest(sample[n])
class Test(unittest.TestCase):
 def test_valid(self):
  raw=encoded(base); out=validate(raw,digest(raw),fixture_read)
  self.assertEqual(out["state"],"INVENTORY_VERIFIED_ONLY")
  self.assertEqual(out["render"],"NOT_RUN")
  self.assertEqual(out["appengine"],"NOT_CONNECTED")
 def rejects(self, mutate):
  d=copy.deepcopy(base); mutate(d); raw=encoded(d)
  with self.assertRaises((Refused,KeyError)): validate(raw,digest(raw),fixture_read)
 def test_retrieval(self): self.rejects(lambda d:d.update(retrieval="403"))
 def test_wrong_platform(self): self.rejects(lambda d:d.update(platform="windows"))
 def test_wrong_product(self): self.rejects(lambda d:d.update(product=542))
 def test_float_product(self): self.rejects(lambda d:d.update(product=647.0))
 def test_missing_manifest(self): self.rejects(lambda d:d["files"].pop("manifest.json"))
 def test_traversal(self): self.rejects(lambda d:d["files"].update({"../leak":entry(b"x")}))
 def test_encoded_path(self): self.rejects(lambda d:d["files"].update({"x%2Fy":entry(b"x")}))
 def test_case_collision(self): self.rejects(lambda d:d["files"].update({"INDEX.HTML":entry(b"x")}))
 def test_missing_asset(self): self.rejects(lambda d:d["files"].update({"absent.js":entry(b"x")}))
 def test_wrong_size(self): self.rejects(lambda d:d["files"]["index.html"].update(size=1))
 def test_wrong_hash(self): self.rejects(lambda d:d["files"]["index.html"].update(sha256="0"*64))
 def test_pin_mismatch(self):
  raw=encoded(base)
  with self.assertRaises(Refused):validate(raw,"0"*64,fixture_read)
 def test_duplicate_json(self):
  raw=b'{"schema":1,"schema":2}'
  with self.assertRaises(Refused):validate(raw,digest(raw),fixture_read)
 def test_real_file(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp).resolve()
   (root/"index.html").write_bytes(sample["index.html"])
   fd=open_directory(str(root))
   try:
    self.assertEqual(inspect_asset(fd,"index.html",len(sample["index.html"])),
                     fixture_read("index.html",0))
    with self.assertRaises(Refused):inspect_asset(fd,"index.html",1)
    with self.assertRaises(OSError):inspect_asset(fd,"absent.txt",1)
   finally: os.close(fd)
 def test_symlink_parent(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp).resolve()
   (root/"actual").mkdir()
   (root/"alias").symlink_to(root/"actual",target_is_directory=True)
   with self.assertRaises(OSError):open_directory(str(root/"alias"))
 def test_symlink_file(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp).resolve()
   (root/"actual.txt").write_bytes(b"x")
   (root/"alias.txt").symlink_to(root/"actual.txt")
   fd=open_directory(str(root))
   try:
    with self.assertRaises(Refused):inspect_asset(fd,"alias.txt",1)
   finally: os.close(fd)
 def test_special_file_refused_before_open(self):
  fake=SimpleNamespace(st_mode=stat.S_IFIFO,st_nlink=1,st_size=1)
  with patch.object(os,"dup",return_value=98), patch.object(os,"close"), patch.object(os,"stat",return_value=fake) as pre, patch.object(os,"open") as opener:
   with self.assertRaises(Refused):inspect_asset(97,"blocked",1)
   pre.assert_called_once_with("blocked",dir_fd=98,follow_symlinks=False)
   opener.assert_not_called()
 def test_replaced_regular_asset_refused_before_read(self):
  fake=SimpleNamespace(st_mode=stat.S_IFREG|0o600,st_nlink=1,st_size=1,st_dev=1,st_ino=1,st_ctime_ns=2,st_mtime_ns=3)
  changed=copy.copy(fake); changed.st_ino=2
  with patch.object(os,"dup",return_value=98), patch.object(os,"close"), patch.object(os,"stat",return_value=fake), patch.object(os,"open",return_value=99), patch.object(os,"fstat",return_value=changed), patch.object(os,"read") as reader:
   with self.assertRaises(Refused):inspect_asset(97,"blocked",1)
   reader.assert_not_called()
 def test_hardlink_asset_refused_before_open(self):
  fake=SimpleNamespace(st_mode=stat.S_IFREG|0o600,st_nlink=2,st_size=1)
  with patch.object(os,"dup",return_value=98), patch.object(os,"close"), patch.object(os,"stat",return_value=fake), patch.object(os,"open") as opener:
   with self.assertRaises(Refused):inspect_asset(97,"blocked",1)
   opener.assert_not_called()
 def test_cli_valid(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp).resolve()
   for n,b in sample.items(): (root/n).write_bytes(b)
   raw=encoded(base); output=io.StringIO()
   args=["mac647_preflight.py","--root",str(root),"--inventory-sha256",digest(raw)]
   with patch("sys.argv",args), patch("sys.stdin",io.TextIOWrapper(io.BytesIO(raw))), redirect_stdout(output):
    self.assertEqual(main(),0)
   self.assertEqual(json.loads(output.getvalue())["state"],"INVENTORY_VERIFIED_ONLY")
 def test_cli_refuses_missing_manifest(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp).resolve()
   (root/"index.html").write_bytes(sample["index.html"])
   raw=encoded(base); output=io.StringIO()
   args=["mac647_preflight.py","--root",str(root),"--inventory-sha256",digest(raw)]
   with patch("sys.argv",args), patch("sys.stdin",io.TextIOWrapper(io.BytesIO(raw))), redirect_stdout(output):
    self.assertEqual(main(),1)
   self.assertEqual(json.loads(output.getvalue())["state"],"REFUSED")
if __name__ == "__main__":
 unittest.main(verbosity=2)
