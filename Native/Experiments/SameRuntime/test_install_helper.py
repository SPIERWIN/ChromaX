#!/usr/bin/env python3
"""Synthetic filesystem and argument tests only."""
import argparse, contextlib, io, itertools, json, os, plistlib, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import install_helper as ih

class InstallerTest(unittest.TestCase):
    def test_plist(self):
        target=Path('/Users/example/Library/Application Support/OrnataChroma/SameRuntime')
        plain=plistlib.loads(ih.plist_bytes(target,Path('/usr/bin/python3'),False))
        self.assertEqual(plain['Label'], ih.LABEL)
        args=plain['ProgramArguments']
        self.assertEqual(args, ['/usr/bin/python3',str(target/'runtime.py'),'--watch'])
        self.assertFalse(plain['KeepAlive'])
        self.assertTrue(plain['RunAtLoad'])
        self.assertEqual(plistlib.loads(ih.plist_bytes(target,Path('/usr/bin/python3'),True))['ProgramArguments'],args+['--open-chroma-after-ready'])
        self.assertNotIn('Synapse.app',repr(plain))
    def test_path(self):
        h=Path('/Users/example')
        root, stage, backup, plist, db=ih.paths(h)
        self.assertEqual(stage,root/'SameRuntime')
        self.assertEqual(backup.parent,root)
        self.assertNotIn('User Data',str(backup))
        self.assertTrue(str(db).endswith('Default/Local Storage/leveldb'))
        self.assertEqual(plist,h/'Library/LaunchAgents/local.ornata.same-runtime.plist')
    def test_refusal_unknown_stage(self):
        with tempfile.TemporaryDirectory() as d:
            base=Path(d).resolve()
            with self.assertRaises(RuntimeError): ih.owned_stage(base)
            with self.assertRaises(RuntimeError): ih.private_dir(base/'missing')
            (base/'link').symlink_to(base)
            with self.assertRaises(RuntimeError): ih.private_dir(base/'link')
            self.assertTrue(base.exists())
    def test_refusal_unknown_plist(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve()
            p=root/'foreign.plist'; p.write_bytes(b'unknown'); p.chmod(0o600)
            with self.assertRaises(RuntimeError): ih.own_plist(p,root,{'python':'/usr/bin/python3'})
            self.assertEqual(p.read_bytes(),b'unknown')
    def test_dry_run_no_side_effects(self):
        with tempfile.TemporaryDirectory() as d:
            home=Path(d).resolve()
            with patch.object(ih,'cmd',side_effect=AssertionError('unexpected command')):
                ih.install(argparse.Namespace(apply_compat=True,enable=True,open_chroma_after_ready=True,confirm=False,dry_run=True),home)
                ih.disable(argparse.Namespace(undo_compat=True,confirm=False,dry_run=True),home)
            self.assertEqual(list(home.iterdir()),[])
    def test_no_confirmation(self):
        with self.assertRaisesRegex(RuntimeError,'confirm'):
            ih.install(argparse.Namespace(apply_compat=True,enable=True,open_chroma_after_ready=False,confirm=False,dry_run=False),Path('/nonexistent'))
        with self.assertRaisesRegex(RuntimeError,'confirm'):
            ih.disable(argparse.Namespace(undo_compat=True,confirm=False,dry_run=False),Path('/nonexistent'))
    def test_lock(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d).resolve()/'lock'
            with ih.lock_file(p):
                with self.assertRaises(RuntimeError):
                    with ih.lock_file(p): self.fail('unexpected lock')
    def test_bootstrap_failure_rollback(self):
        with tempfile.TemporaryDirectory() as d:
            home=Path(d).resolve()
            root, stage, backup, plist, db=ih.paths(home)
            root.mkdir(mode=0o700,parents=True); stage.mkdir(mode=0o700); plist.parent.mkdir(mode=0o700,parents=True)
            record={'python':'/usr/bin/python3','node':'/usr/bin/node'}
            calls=[]
            def run(args,**kw):
                if str(args[0])=='/bin/launchctl' and args[1]=='bootstrap': raise RuntimeError('bootstrap failure')
            def compat(directory,record,action,db,backup):
                calls.append(action)
                return 'installed' if action=='apply' else 'removed'
            with patch.object(ih,'service_status',return_value=False), patch.object(ih,'cmd',side_effect=run), patch.object(ih,'stage',return_value=record), patch.object(ih,'compatible',side_effect=compat), patch.object(ih.shutil,'which',side_effect=lambda n:'/bin/ls'):
                with self.assertRaisesRegex(RuntimeError,'bootstrap failure'):
                    ih.install(argparse.Namespace(apply_compat=True,enable=True,open_chroma_after_ready=False,confirm=True,dry_run=False),home)
            self.assertEqual(calls,['apply','undo'])
            self.assertFalse(plist.exists())
    def stage(self,root,python,node):
        for name in ih.ITEMS:(root/name).write_text(name)
        (root/'node_modules').mkdir()
        record={'schema':1,'files':{n:ih.digest(root/n) for n in ih.ITEMS},'python':python,'node':node}
        (root/ih.MARKER).write_text(json.dumps(record));(root/ih.MARKER).chmod(0o600)
        return record
    def test_disable_after_python_update(self):
        with tempfile.TemporaryDirectory() as d:
            home=Path(d).resolve();root,directory,_,plist,_=ih.paths(home)
            directory.mkdir(mode=0o700,parents=True);root.chmod(0o700);plist.parent.mkdir(parents=True)
            self.stage(directory,'/gone/3.15.3/python3','/gone/node')
            plist.write_bytes(ih.plist_bytes(directory,Path('/gone/3.15.3/python3'),True));plist.chmod(0o600)
            with self.assertRaisesRegex(RuntimeError,'Interpréteur'): ih.owned_stage(directory)
            with patch.object(ih,'service_status',return_value=False):
                with self.assertRaisesRegex(RuntimeError,'Interpréteur'):
                    ih.disable(argparse.Namespace(undo_compat=True,confirm=True,dry_run=False),home)
                self.assertTrue(plist.exists())
                ih.disable(argparse.Namespace(undo_compat=False,confirm=True,dry_run=False),home)
            self.assertFalse(plist.exists())
    def test_disable_waits_for_slow_exit(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d).resolve()/'agent.plist'
            for answers,stopped in (([True,True,True,False,False],True),(itertools.repeat(True),False)):
                p.write_bytes(b'x');clock=itertools.count(0,4)
                with patch.object(ih,'own_plist'),patch.object(ih,'cmd') as cmd,patch.object(ih,'service_status',side_effect=answers),\
                    patch.object(ih.time,'sleep'),patch.object(ih.time,'monotonic',side_effect=lambda:next(clock)):
                    if stopped: ih.disable_agent(p,p.parent,{})
                    else:
                        with self.assertRaisesRegex(RuntimeError,'toujours chargé'): ih.disable_agent(p,p.parent,{})
                self.assertEqual(cmd.call_count,1)
                self.assertEqual(p.exists(),not stopped)
    def test_service_python(self):
        with tempfile.TemporaryDirectory() as d:
            system=Path(d).resolve()/'python3';system.write_text('')
            with patch.object(ih,'SYSTEM_PYTHON',system),contextlib.redirect_stderr(io.StringIO()) as err:
                with patch.object(ih.subprocess,'run') as run:
                    self.assertEqual(ih.service_python(),system)
                    self.assertEqual(run.call_args_list[0].args[0][0],'/usr/bin/xcode-select')
                self.assertEqual(err.getvalue(),'')
                # No developer tools: the system command must not even be tried.
                with patch.object(ih.subprocess,'run',side_effect=subprocess.CalledProcessError(2,'xcode-select')) as run:
                    self.assertEqual(ih.service_python(),Path(sys.executable).resolve())
                    self.assertEqual(run.call_count,1)
                self.assertIn('mise à jour de Python',err.getvalue())
    def test_refuse_enable_without_compat(self):
        with self.assertRaisesRegex(RuntimeError,'déclaration'):
            ih.install(argparse.Namespace(apply_compat=False,enable=True,open_chroma_after_ready=False,confirm=False,dry_run=True),Path('/nonexistent'))

if __name__=='__main__': unittest.main()
