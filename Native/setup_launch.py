#!/usr/bin/env python3
"""Install the small user-level launcher, not another copy of Razer."""
from pathlib import Path
import argparse, plistlib, subprocess, sys, os, hashlib
LABEL='local.ornata.chroma'
PIN='9b07b3318a5756a6ebf45dcab0c419b2c2bab312f17a953801e2dcbbaf7a9751'

def configure(dest,home,python,install=True):
    runtime=dest/'runtime.py'
    if not runtime.is_file():raise RuntimeError('runtime.py missing')
    launch=home/'Library/LaunchAgents'/f'{LABEL}.plist'
    app=home/'Applications'/'Chroma Ornata.app'
    exe=app/'Contents/MacOS/Chroma Ornata'
    if launch.exists() or app.exists():raise RuntimeError('existing launcher detected; stop and back it up before installing again')
    if not install:return
    exe.parent.mkdir(parents=True,exist_ok=False)
    (app/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundleName':'Chroma Ornata','CFBundleDisplayName':'Chroma Ornata','CFBundleIdentifier':'local.ornata.chroma.launcher','CFBundleExecutable':'Chroma Ornata','CFBundlePackageType':'APPL','CFBundleVersion':'1','CFBundleShortVersionString':'1.0','LSUIElement':True,'LSMinimumSystemVersion':'13.0'}))
    exe.write_text('''#!/bin/zsh
set -eu
label=local.ornata.chroma
uid=$(/usr/bin/id -u)
if ! /bin/launchctl print gui/$uid/$label >/dev/null 2>&1; then
  /bin/launchctl bootstrap gui/$uid "$HOME/Library/LaunchAgents/$label.plist"
elif /bin/launchctl print gui/$uid/$label | /usr/bin/grep -q 'state = running'; then
  /usr/bin/open -a "$HOME/Library/Razer/RazerAppEngine/Razer.app"
else
  /bin/launchctl kickstart gui/$uid/$label
fi
''');exe.chmod(0o700)
    launch.parent.mkdir(parents=True,exist_ok=True)
    launch.write_bytes(plistlib.dumps({'Label':LABEL,'ProgramArguments':[python,str(runtime)],'WorkingDirectory':str(dest),'RunAtLoad':True,'KeepAlive':False,'StandardOutPath':str(dest/'runtime.log'),'StandardErrorPath':str(dest/'runtime.log'),'ProcessType':'Interactive'}));launch.chmod(0o600)
    print('Installé :',app,'\net',launch)

def preflight(home):
    if sys.version_info<(3,11):raise RuntimeError('Python 3.11+ nécessaire')
    if sys.platform!='darwin':raise RuntimeError('macOS uniquement')
    app=home/'Library/Razer/RazerAppEngine/Razer.app/Contents/Resources/app.asar'
    if not app.is_file():raise RuntimeError('Installer et ouvrir Razer Chroma officiel en invité une première fois')
    with app.open('rb') as f:actual=hashlib.file_digest(f,'sha256').hexdigest()
    if actual!=PIN:raise RuntimeError('Version Razer différente du build validé 4.4.25.194 : arrêt par sécurité')
    data=home/'Library/Application Support/Razer/RazerAppEngine/User Data/Apps'
    for name in ['Common/RzLightingEngineApi_4.0.56.dylib','Common/lighting_driver_1.9.11.dylib','ChromaApp/libChromaStudioNative_v0.0.4.dylib','Common/libRzAudioCapture_1.0.1.dylib','Common/RzDLLService/RzSystemCommon_v1.0.8.dylib','Common/RzDLLService/RzSystemService_v1.0.8.dylib']:
        if not (data/name).is_file():raise RuntimeError('Bibliothèque officielle manquante : '+name+' ; ouvrir Studio officiel et terminer l’installation du module.')
    print('Version et bibliothèques officielles vérifiées.')
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--check',action='store_true');ap.add_argument('--destination',type=Path,default=Path.home()/'Library/Application Support/OrnataChroma');args=ap.parse_args()
    home=Path.home();preflight(home)
    if not args.check:configure(args.destination,home,sys.executable)
