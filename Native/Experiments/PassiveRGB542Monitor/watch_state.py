# SPDX-License-Identifier: GPL-3.0-or-later
"""Pure state reduction for previously sanitized, product-only event metadata.
Does not read logs, files, device data or input; no external effects; no scheduler.
"""
from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple
class Kind(str,Enum):
    SESSION='session-start'
    MANIFEST='manifest-ready'
    DRIVER_ON='driver-true'
    DRIVER_OFF='driver-false'
    READY='device-info-ready'
    ADD='native-add-completed'
    NATIVE_READY='native-ready'
    EFFECT='effect-application-observed'
    REMOVE='native-remove'
    ERROR='native-explicit-error'
    STOP='session-ended'
@dataclass(frozen=True)
class Event:
    product:int; generation:int; at_ms:int; kind:Kind
@dataclass(frozen=True)
class Report:
    stage:str; generation:Optional[int]; last_effect_ms:Optional[int]; uncertain:bool
    last_seen_ms:Optional[int]=None
    last_evidence_ms:Optional[int]=None

def reduce(events:Tuple[Event,...],now_ms:int,stale_ms:int=300000)->Report:
    if type(now_ms) is not int or now_ms<0 or type(stale_ms) is not int or stale_ms<=0:
        raise ValueError('invalid clock')
    generation=None; last_seen=None; last_evidence=None
    stage='UNKNOWN'; step=0; last_effect=None; uncertain=False
    want=(Kind.MANIFEST,Kind.DRIVER_ON,Kind.READY,Kind.ADD,Kind.NATIVE_READY)
    phases=('WAITING_DRIVER','DRIVER_DECLARED','INFO_READY','NATIVE_ADD','NATIVE_READY')
    for e in events:
        if type(e) is not Event or type(e.product) is not int or type(e.generation) is not int or type(e.at_ms) is not int or type(e.kind) is not Kind:
            raise ValueError('invalid metadata event')
        if e.product!=542:continue
        if e.generation<0 or e.at_ms<0 or e.at_ms>now_ms:
            raise ValueError('invalid event clock or generation')
        if e.kind is Kind.SESSION:
            if generation is not None and (e.generation<=generation or e.at_ms<last_seen):
                uncertain=True;continue
            generation=e.generation;last_seen=last_evidence=e.at_ms
            stage='WAITING';step=0;last_effect=None;uncertain=False;continue
        if generation is None or e.generation<generation:continue
        if e.generation>generation:
            # A future generation without a new session cannot inherit current evidence.
            uncertain=True;continue
        if e.at_ms<last_seen:
            uncertain=True;continue
        last_seen=e.at_ms
        if stage in ('STOPPED','BLOCKED'):continue
        if e.kind in (Kind.REMOVE,Kind.ERROR,Kind.DRIVER_OFF,Kind.STOP):
            # A negative driver observation cannot establish an absent manifest.
            # Before DRIVER_ON, this is pending and does not refresh evidence.
            if e.kind is Kind.DRIVER_OFF and step<2:continue
            stage='STOPPED' if e.kind is Kind.STOP else 'BLOCKED'
            step=0;last_effect=None;last_evidence=e.at_ms;continue
        if uncertain or e.at_ms-last_evidence>=stale_ms:
            # A stale or causally broken chain cannot be revived by later metadata.
            uncertain=True;continue
        if e.kind in want:
            idx=want.index(e.kind)
            if idx<step:continue  # duplicate prior stage, not fresh evidence
            if idx>step:
                uncertain=True;continue  # missing causal predecessor
            step+=1;stage=phases[step-1];last_evidence=e.at_ms
        elif e.kind is Kind.EFFECT:
            if step!=len(want):
                uncertain=True;continue
            if last_effect is not None and e.at_ms==last_effect:continue
            last_effect=last_evidence=e.at_ms;stage='EFFECT_OBSERVED'
    if generation is None:return Report('UNKNOWN',None,None,uncertain,None,None)
    if stage not in ('STOPPED','BLOCKED') and (uncertain or now_ms-last_evidence>=stale_ms):
        return Report('UNCONFIRMED',generation,last_effect,True,last_seen,last_evidence)
    return Report(stage,generation,last_effect,uncertain,last_seen,last_evidence)
