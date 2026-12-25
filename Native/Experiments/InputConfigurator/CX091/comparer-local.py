#!/usr/bin/env python3
"""CX-091 : analyse statique hors réseau de copies de référence 647/688.
Aucune acquisition réseau, aucune exécution des fichiers de référence.
  comparer-local.py analyser DOSSIER
  comparer-local.py autotest DOSSIER
"""
import collections, hashlib, json, re, sys
from pathlib import Path
from urllib.parse import urljoin

HOTES = {'mac': 'apps-mac.razer.com', 'windows': 'apps.razer.com'}
EDITIONS = [f'{p}-{m}-{s}' for s in ('ui', 'mw') for p in HOTES for m in (647, 688)]
# Catégories servies par des caches partagés, relevées dans les huit workers.
SOUPLES = {
    'assets-partages': r'/synapse/assets/',
    'images': r'/products.*PluginImages/.*\.(png|avif)$|\.ico$|favicon\.(png|gif|avif|ico|svg)$',
    'eclairage': r'/lighting-(engine/manifest|manifests)/DeviceManifest_\d+_\d+\.json',
    'installateur': r'installer-manifest\.json|manifest-\d+\.\d+\.\d+\.json',
}
def base(ed):
    p, m, s = ed.split('-')
    return HOTES[p], f'/synapse/products/{m}/{s}/'


def lire(dossier, ed, nom):
    return (dossier / ed / nom).read_text(encoding='utf-8', errors='replace')


def entrees(worker):
    a = worker.index("=[{'revision'")
    bloc = worker[a + 2:worker.index('}]', a) + 1]
    e = re.findall(r"\{'revision':(null|'[^']*'),'url':'([^']*)'\}", bloc)
    if len(e) != bloc.count('{'):
        raise ValueError('liste de précache non comprise en entier')
    return [(u, None if r == 'null' else r.strip("'")) for r, u in e]


def etage(url):
    return next((k for k, r in SOUPLES.items() if re.search(r, url)), 'strict')


def chunks(js):
    """Noms produits par les fonctions de nommage webpack (JS et CSS)."""
    noms = set()
    table = r'\{(?:"?[\w.-]+"?:"[^"]*",?)+\}'
    motif = rf'(?:"([^"]*)"\+)?\(*({table})\)?\[\w\]\|\|\w\)\+"\."\+({table})\[\w\]\+"(\.[^"]*(?:js|css))"'
    for pre, n, h, suf in re.findall(motif, js):
        d = lambda t: {k.strip('"'): v for k, v in re.findall(r'("?[\w.-]+"?):"([^"]*)"', t)}
        n, h = d(n), d(h)
        noms |= {pre + n.get(k, k) + '.' + v + suf for k, v in h.items()}
    if not noms:
        raise ValueError('table de chunks introuvable')
    return noms


def analyse(ed, index, worker, js, partages):
    _, b = base(ed)
    e = entrees(worker)
    pre = {urljoin(b, u) for u, _ in e}
    ch = {urljoin(b, c) for c in chunks(js)}
    scripts = {urljoin(b, u) for u in re.findall(r'<script[^>]*\ssrc="([^"]+)"', index)}
    communs = {u for u in scripts if u.startswith('/synapse/assets/')}
    return {
        'entrees': len(e), 'uniques': len(pre),
        'etages': dict(collections.Counter(etage(urljoin(b, u)) for u, _ in e)),
        'chunks': len(ch), 'chunks_hors_precache': sorted(ch - pre),
        'scripts_index_propres_hors_precache': sorted(scripts - communs - pre),
        'scripts_partages': len(communs),
        'scripts_partages_dans_precache_produit': len(communs & pre),
        'scripts_partages_hors_index_commun': sorted(communs - partages),
        'manifestes_eclairage_embarques': sum('lighting-manifests/' in u for u in pre),
        'reprises_x5': 'after all retries' in worker,
        'network_first_sur_demande': 'X-SW-Strategy' in worker,
        'echec_souple_avale': 'cacheSynapseAssets install failed' in worker,
        'echec_strict_bloquant': 'bad-precaching-response' in worker,
        'charge_index_commun': '"/synapse/assets/index.json"' in worker,
    }


def pieces(dossier, ed):
    return [lire(dossier, ed, n) for n in ('index.html', 'service-worker.js', 'main.js')] + [
        {x['url'] for x in json.loads(lire(dossier, ed, 'assets-index.json'))}]


def analyser(dossier):
    return {ed: analyse(ed, *pieces(dossier, ed)) | {'sha256': {
        n: hashlib.sha256((dossier / ed / n).read_bytes()).hexdigest()
        for n in ('index.html', 'service-worker.js', 'main.js', 'assets-index.json')}} for ed in EDITIONS}


def autotest(dossier):
    for ed in EDITIONS:
        i, w, j, p = pieces(dossier, ed)
        s = analyse(ed, i, w, j, p)
        assert not s['chunks_hors_precache'] and not s['scripts_partages_hors_index_commun'], ed
        c = next(u for u, _ in entrees(w) if urljoin('/', u).lstrip('/') in {k for k in chunks(j)})
        w2 = re.sub(r"\{'revision':null,'url':'" + re.escape(c) + r"'\},?", '', w, count=1)
        assert len(analyse(ed, i, w2, j, p)['chunks_hors_precache']) == 1, ed
        commun = next(u for u in re.findall(r'src="(/synapse/assets/[^"]+)"', i))
        assert analyse(ed, i, w, j, p - {commun})['scripts_partages_hors_index_commun'] == [commun], ed
        try:
            entrees(w.replace("{'revision':null,", "{'revision':0,", 1))
            raise SystemExit(f'{ed} : entrée illisible non détectée')
        except ValueError:
            pass
    return {'editions': len(EDITIONS), 'mutations_detectees': 3 * len(EDITIONS)}


if __name__ == '__main__':
    commandes = {'analyser': analyser, 'autotest': autotest}
    if len(sys.argv) != 3 or sys.argv[1] not in commandes:
        raise SystemExit(__doc__)
    r = commandes[sys.argv[1]](Path(sys.argv[2]))
    if r is not None:
        print(json.dumps(r, ensure_ascii=False, indent=1))
