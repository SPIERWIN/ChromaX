#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Barrière de livraison Swift, sur le seul hôte CX089 généré et épinglé."""
import hashlib
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent


def once(text, before, after):
    if text.count(before) != 1:
        raise ValueError('ANCHOR_MISMATCH ' + before[:70])
    return text.replace(before, after)


def apply(host):
    path = host / 'main.swift'
    original = path.read_text()
    # Exact CX089 output, independently reconstructed from the pinned Git base.
    expected = (HERE / 'HOST-BASE-SHA256.txt').read_text().strip()
    if hashlib.sha256(original.encode()).hexdigest() != expected:
        raise ValueError('HOST_PIN_MISMATCH')
    text = once(original, 'session:NodeSession?,terminating=false',
                'session:NodeSession?,terminating=false,finishRequested=false')
    text = once(text,
                '   guard !terminating,message.name=="chromaxFixture",',
                '   guard !terminating else{replyHandler(nil,"CLOSED");return}\n'
                '   guard message.name=="chromaxFixture",')
    text = once(text, '   s.request(raw){text,error in replyHandler(text,error)}',
                '''   s.request(raw){ [weak self] text,error in
     // The exchange may finish after windowWillClose or termination began.
     // Settle WebKit exactly once, without delivering a stale view or retrying.
     guard let self=self,!self.terminating,self.session === s else{
       replyHandler(nil,"CLOSED");return
     }
     replyHandler(text,error)
   }''')
    text = once(text,
                ' func applicationShouldTerminateAfterLastWindowClosed(',
                ''' func windowWillClose(_ notification:Notification){
   guard let closingWindow=notification.object as? NSWindow,closingWindow === window else{return}
   terminating=true
 }
 func applicationShouldTerminateAfterLastWindowClosed(''')
    text = once(text,
                '   guard let s=session else{return .terminateNow};if terminating{return .terminateLater};terminating=true',
                '''   terminating=true
   guard let s=session else{return .terminateNow};if finishRequested{return .terminateLater};finishRequested=true''')
    path.write_text(text)
    return hashlib.sha256(text.encode()).hexdigest()


if __name__ == '__main__':
    print(apply(Path(sys.argv[1]).resolve()))
