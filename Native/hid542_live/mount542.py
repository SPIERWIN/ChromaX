"""Depuis le dossier du banc Mac, charger uniquement les routes du module."""
from pathlib import Path
import hashlib
def mount(files):
    base=Path(__file__).resolve().parent
    prefix='/synapse/products/542/mw/'
    for line in (base/'SHA256SUMS').read_text().splitlines():
        expected,name=line.split()
        if Path(name).name!=name or hashlib.sha256((base/name).read_bytes()).hexdigest()!=expected:
            raise ValueError('archive')
    for name in ('index.html','product.mjs','layout.mjs','hid.mjs','fr.json','model.json'):
        files[prefix+name]=base/name
    states='origin context model layout no-usb-api cancelled host-error no-list ambiguous no-match serial-mismatch partial-host hid-unavailable interface-unknown no-hid2 bad-path hid2-stop invalid usb-ambiguous-distinct hid-duplicate-identical hid-ambiguous-distinct open-already-attempted open-refused open-error open-confirmed-release-confirmed open-confirmed-release-unconfirmed edition-error-released edition-error-release-unconfirmed fw-unconfirmed-released fw-unconfirmed-release-unconfirmed edition-send-unconfirmed-released edition-send-unconfirmed-release-unconfirmed edition-response-unconfirmed-released edition-response-unconfirmed-release-unconfirmed cancelled-released cancelled-release-unconfirmed device-mode-confirmed runtime-driver-initialized profile-confirmed profile-refused profile-refused-released identity-confirmed identity-without-serial identity-unconfirmed profile-runtime-initialized runtime-waiting-confirmed runtime-initialized-event-released runtime-initialized-event-release-unconfirmed runtime-waiting-no-init-released runtime-waiting-no-init-release-unconfirmed runtime-waiting-unconfirmed-released runtime-waiting-unconfirmed-release-unconfirmed runtime-error-released runtime-error-release-unconfirmed'.split()
    for state in states+['usb-duplicate-'+s for s in states]:
        files[prefix+'result-'+state+'.txt']=base/'stop.txt'
