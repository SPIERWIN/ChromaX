# SPDX-License-Identifier: GPL-3.0-or-later
import unittest
from watch_state import Event,Kind,reduce

def ev(k,t,gen=1,pid=542):return Event(pid,gen,t,k)
S=(ev(Kind.SESSION,1),ev(Kind.MANIFEST,2),ev(Kind.DRIVER_OFF,3),ev(Kind.DRIVER_ON,4),ev(Kind.READY,5),ev(Kind.ADD,6),ev(Kind.NATIVE_READY,7))
class Unit(unittest.TestCase):
 def test_no_session(self):self.assertEqual(reduce((ev(Kind.EFFECT,2),),10).stage,'UNKNOWN')
 def test_manifest_only(self):self.assertEqual(reduce(S[:3],10).stage,'WAITING_DRIVER')
 def test_native(self):self.assertEqual(reduce(S,10).stage,'NATIVE_READY')
 def test_effect_without_native(self):self.assertEqual(reduce(S[:3]+(ev(Kind.EFFECT,8),),10).stage,'UNCONFIRMED')
 def test_effect_observed_metadata(self):self.assertEqual(reduce(S+(ev(Kind.EFFECT,8),),10).stage,'EFFECT_OBSERVED')
 def test_other_product_ignored(self):self.assertEqual(reduce(S[:3]+(ev(Kind.DRIVER_ON,4,pid=647),),10).stage,'WAITING_DRIVER')
 def test_ready_out_of_order(self):self.assertEqual(reduce(S[:3]+(ev(Kind.NATIVE_READY,4),),10).stage,'UNCONFIRMED')
 def test_late_event(self):self.assertEqual(reduce(S+(ev(Kind.EFFECT,2),),10).stage,'UNCONFIRMED')
 def test_restart_clears(self):self.assertEqual(reduce(S+(ev(Kind.SESSION,9,gen=2),),10).stage,'WAITING')
 def test_stale_generation_ignored(self):self.assertEqual(reduce(S+(ev(Kind.SESSION,9,gen=2),ev(Kind.EFFECT,10)),12).stage,'WAITING')
 def test_remove_blocks(self):self.assertEqual(reduce(S+(ev(Kind.REMOVE,8),ev(Kind.EFFECT,9)),10).stage,'BLOCKED')
 def test_driver_loss_blocks(self):self.assertEqual(reduce(S+(ev(Kind.DRIVER_OFF,8),),10).stage,'BLOCKED')
 def test_stop(self):self.assertEqual(reduce(S+(ev(Kind.STOP,8),),10).stage,'STOPPED')
 def test_error(self):self.assertEqual(reduce(S+(ev(Kind.ERROR,8),),10).stage,'BLOCKED')
 def test_stale(self):self.assertEqual(reduce(S,500000).stage,'UNCONFIRMED')
 def test_future_rejected(self):
  with self.assertRaises(ValueError):reduce(S,6)
 def test_invalid_kind_rejected(self):
  with self.assertRaises(ValueError):reduce((Event(542,1,1,'effect'),),10)
 def test_effect_cleared_on_stop(self):self.assertIsNone(reduce(S+(ev(Kind.EFFECT,8),ev(Kind.STOP,9)),10).last_effect_ms)
 def test_report_distinguishes_last_seen_and_evidence(self):
  r=reduce(S+(ev(Kind.EFFECT,8),ev(Kind.MANIFEST,500001)),500001)
  self.assertEqual((r.stage,r.last_seen_ms,r.last_evidence_ms,r.last_effect_ms),('UNCONFIRMED',500001,8,8))
  self.assertTrue(r.uncertain)
 def test_duplicate_manifest_does_not_refresh_native_ready(self):
  r=reduce(S+(ev(Kind.MANIFEST,300007),),300007)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',7))
 def test_duplicate_effect_same_timestamp_does_not_refresh(self):
  r=reduce(S+(ev(Kind.EFFECT,8),ev(Kind.EFFECT,8)),300008)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',8))
 def test_duplicate_stage_before_cutoff_preserves_original_evidence(self):
  r=reduce(S+(ev(Kind.EFFECT,8),ev(Kind.ADD,100000)),200000)
  self.assertEqual((r.stage,r.last_seen_ms,r.last_evidence_ms),('EFFECT_OBSERVED',100000,8))
 def test_freshness_cutoff_before(self):self.assertEqual(reduce(S,300006).stage,'NATIVE_READY')
 def test_freshness_cutoff_exact(self):self.assertEqual(reduce(S,300007).stage,'UNCONFIRMED')
 def test_effect_after_stale_native_does_not_revive(self):
  r=reduce(S+(ev(Kind.EFFECT,300007),ev(Kind.EFFECT,300008)),300008)
  self.assertEqual((r.stage,r.last_effect_ms,r.last_evidence_ms),('UNCONFIRMED',None,7))
 def test_new_effect_before_cutoff_refreshes_evidence(self):
  r=reduce(S+(ev(Kind.EFFECT,8),ev(Kind.EFFECT,300007)),600006)
  self.assertEqual((r.stage,r.last_effect_ms,r.last_evidence_ms),('EFFECT_OBSERVED',300007,300007))
 def test_driver_false_before_manifest_no_inference(self):
  r=reduce((ev(Kind.SESSION,1),ev(Kind.DRIVER_OFF,2)),3)
  self.assertEqual((r.stage,r.last_seen_ms,r.last_evidence_ms),('WAITING',2,1))
 def test_driver_false_without_manifest_does_not_refresh(self):
  r=reduce((ev(Kind.SESSION,1),ev(Kind.DRIVER_OFF,300001)),300001)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',1))
 def test_driver_on_before_manifest_invalidates_chain(self):
  events=(ev(Kind.SESSION,1),ev(Kind.DRIVER_ON,2),ev(Kind.MANIFEST,3),ev(Kind.DRIVER_ON,4))
  r=reduce(events,5);self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',1))
 def test_skipped_phase_cannot_be_filled_later(self):
  r=reduce(S[:4]+(ev(Kind.ADD,5),ev(Kind.READY,6),ev(Kind.ADD,7),ev(Kind.NATIVE_READY,8)),9)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',4))
 def test_equal_timestamp_valid_order(self):
  events=tuple(ev(e.kind,1) for e in S);self.assertEqual(reduce(events,2).stage,'NATIVE_READY')
 def test_future_generation_without_session_invalidates_previous(self):
  self.assertEqual(reduce(S+(ev(Kind.EFFECT,8,gen=2),),9).stage,'UNCONFIRMED')
 def test_new_generation_reestablishes_after_stale(self):
  events=S+(ev(Kind.SESSION,500000,gen=2),ev(Kind.MANIFEST,500001,gen=2))
  self.assertEqual(reduce(events,500002).stage,'WAITING_DRIVER')
 def test_duplicate_session_does_not_restore_after_stale(self):
  r=reduce(S+(ev(Kind.SESSION,500001),),500002)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',7))
 def test_gap_between_positive_phases_is_cutoff(self):
  r=reduce((ev(Kind.SESSION,1),ev(Kind.MANIFEST,300001)),300002)
  self.assertEqual((r.stage,r.last_evidence_ms),('UNCONFIRMED',1))
 def test_negative_now_without_events_rejected(self):
  with self.assertRaises(ValueError):reduce((),-1)
 def test_nonpositive_stale_threshold_rejected(self):
  for val in (0,-1,True):
   with self.assertRaises(ValueError):reduce((),1,val)
 def test_stale_then_remove_is_terminal(self):
  r=reduce(S+(ev(Kind.MANIFEST,500001),ev(Kind.REMOVE,500002)),500003)
  self.assertEqual(r.stage,'BLOCKED')
if __name__=='__main__':unittest.main()
