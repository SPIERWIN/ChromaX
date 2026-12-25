# SPDX-License-Identifier: GPL-3.0-or-later
import importlib.util
from pathlib import Path
import sys, tempfile, unittest
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('candidate',ROOT/'make_companion.py')
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
base=Path(sys.argv.pop(1))
renderer,html,h=m.candidate(base)
good=html.decode()
class Candidate(unittest.TestCase):
 def test_pins_and_exact_output(self):
  self.assertEqual(m.sha(renderer),'b02b29e46d1e71537ca6a65f84e35e65aea63a8b5d3425947ee7040f8ce235c8')
  self.assertEqual(m.sha(html),'a26cbab85893a6847d4fd6d93dc174c89c56903bcd47ac878835a5134a14c837')
  h.validate_document(good,renderer)
 def test_only_presentation_hook(self):
  original=(base/'renderer.js').read_bytes()
  self.assertTrue(renderer.endswith(m.once(original,m.ANCHOR,m.ANCHOR+m.HOOK)))
  self.assertEqual(renderer.count(m.HOOK),1)
 def test_only_new_id(self):
  baseline=m.qa_module()
  d=h.Document();d.feed(good)
  self.assertEqual(set(d.ids)-baseline.REQUIRED_IDS,{'companion-overview'})
  self.assertEqual(len(d.ids),54)
 def test_csp_hash_and_no_network(self):
  self.assertIn(h.policy(renderer),good)
  self.assertIn("connect-src 'none'",good)
  with self.assertRaisesRegex(ValueError,'CSP_MISMATCH'):
   h.validate_document(good.replace("connect-src 'none'","connect-src *"),renderer)
 def test_missing_panel_rejected(self):
  with self.assertRaisesRegex(ValueError,'DOM_ID_OR_STRUCTURE'):
   h.validate_document(good.replace('id="companion-overview"','id="other-overview"'),renderer)
 def test_mutated_renderer_rejected(self):
  with self.assertRaisesRegex(ValueError,'RENDERER_PIN'):
   h.render(renderer+b' ')
 def test_output_cannot_overwrite(self):
  with tempfile.TemporaryDirectory() as d:
   out=Path(d)/'candidate'
   self.assertEqual(m.generate(base,out)['htmlSHA256'],m.sha(html))
   with self.assertRaises(FileExistsError):m.generate(base,out)
   self.assertEqual((out/'Harness.html').read_bytes(),html)
 def test_protected_assembly_tree(self):
  assembly=base.resolve().parents[len(m.ASSEMBLY_SUFFIX)-1]
  for parent in (assembly,base):
   out=parent/'reject-companion-output-test'
   self.assertFalse(out.exists())
   with self.assertRaisesRegex(ValueError,'OUTPUT_INSIDE_PROTECTED_TREE'):
    m.generate(base,out)
   self.assertFalse(out.exists())
 def test_protected_source_trees(self):
  for parent in (ROOT,ROOT.parent/'PORTAGE',ROOT.parent/'GUI'):
   out=parent/'reject-companion-output-test'
   self.assertFalse(out.exists())
   with self.assertRaisesRegex(ValueError,'OUTPUT_INSIDE_PROTECTED_TREE'):
    m.generate(base,out)
   self.assertFalse(out.exists())
 def test_parent_symlink_redirect_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   outer=Path(d); link=outer/'alias'; link.symlink_to(ROOT.parent/'GUI',target_is_directory=True)
   out=link/'reject-companion-output-test'; target=ROOT.parent/'GUI'/out.name
   self.assertFalse(target.exists())
   with self.assertRaisesRegex(ValueError,'OUTPUT_INSIDE_PROTECTED_TREE'):
    m.generate(base,out)
   self.assertFalse(target.exists())
 def test_dangling_destination_symlink_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   outer=Path(d); target=outer/'missing-target'; out=outer/'alias'
   out.symlink_to(target,target_is_directory=True)
   with self.assertRaises(FileExistsError):m.generate(base,out)
   self.assertFalse(target.exists());self.assertTrue(out.is_symlink())
 def test_external_generation_preserves_all_inputs(self):
  roots=(ROOT,ROOT.parent/'PORTAGE',ROOT.parent/'GUI',base.resolve().parents[len(m.ASSEMBLY_SUFFIX)-1])
  def snapshot():
   return {(str(root),str(p.relative_to(root))):m.sha(p.read_bytes())
           for root in roots for p in root.rglob('*') if p.is_file()}
  before=snapshot()
  with tempfile.TemporaryDirectory() as d:
   out=Path(d)/'fresh-candidate'
   self.assertEqual(m.generate(base,out),{'rendererSHA256':m.sha(renderer),'htmlSHA256':m.sha(html)})
  self.assertEqual(snapshot(),before)
 def test_original_unchanged(self):
  self.assertEqual(m.sha((base/'renderer.js').read_bytes()),m.BASE_RENDERER)
  self.assertEqual(m.sha((base/'Harness.html').read_bytes()),m.BASE_HTML)
if __name__=='__main__':unittest.main(verbosity=2)
