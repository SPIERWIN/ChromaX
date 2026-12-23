#!/usr/bin/env python3
'''Declarative registry; no hardware, network, or vendor profile access.'''
import argparse, json, re
from pathlib import Path
MODELS=Path(__file__).resolve().parent/'models'
def identifier(s):
    if not re.fullmatch(r'[0-9A-Fa-f]{4}',s): raise ValueError('USB ID must have four hex digits')
    return s.upper()
def validate():
    products=set(); usb=set(); rows=[]
    for p in sorted(MODELS.glob('*.json')):
        x=json.loads(p.read_text())
        i=x['product_id']; k=(identifier(x['usb_vid']),identifier(x['usb_pid']))
        if type(i) is not int or i<=0 or p.stem!=str(i) or i in products or k in usb: raise ValueError(f'Invalid/duplicate identity: {p.name}')
        if not isinstance(x['name'],str) or not x['name'].strip() or x['status'] not in {'candidate','local-verified'}: raise ValueError(f'Invalid name/status: {p.name}')
        if x['official_connected']!='not-validated': raise ValueError('Official connected support not approved in this release')
        if x['status']=='local-verified' and not (x.get('module') and x.get('evidence')): raise ValueError('Missing proof or adapter')
        products.add(i);usb.add(k);rows.append(x)
    return rows
def main():
    a=argparse.ArgumentParser(description=__doc__);s=a.add_subparsers(dest='cmd',required=True)
    s.add_parser('list');s.add_parser('validate');n=s.add_parser('new');n.add_argument('product_id',type=int);n.add_argument('usb_pid');n.add_argument('name');n.add_argument('--usb-vid',default='1532')
    args=a.parse_args();rows=validate()
    if args.cmd=='new':
        pid=args.product_id;vid=identifier(args.usb_vid);usb=identifier(args.usb_pid)
        if pid<=0 or not args.name.strip() or any(x['product_id']==pid or (x['usb_vid'].upper(),x['usb_pid'].upper())==(vid,usb) for x in rows): raise ValueError('Invalid or already registered identity')
        data=dict(product_id=pid,usb_vid=vid,usb_pid=usb,name=args.name,status='candidate',module=None,evidence=None,official_connected='not-validated')
        with (MODELS/f'{pid}.json').open('x') as f: json.dump(data,f,indent=2);f.write('\n')
        print('Candidate created; no driver installed.')
    elif args.cmd=='list':
        for x in rows: print(x['product_id'],x['usb_vid']+':'+x['usb_pid'],x['status'],x['name'])
    else: print(f'{len(rows)} valid declaration(s)')
if __name__=='__main__':main()
