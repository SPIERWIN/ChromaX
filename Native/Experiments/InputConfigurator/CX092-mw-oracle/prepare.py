"""Reconstituer l'oracle depuis les deux sources documentaires de la PR publique."""
import json
from pathlib import Path

from oracle import CAPABILITIES, CORPUS_MODELS, FACTS, SOURCE_REFS, digest, fixture_reader, inventory_records, table_cell

HERE = Path(__file__).resolve().parent


def prepare(root):
    read = fixture_reader(root)
    sources, data = {}, {}
    for sid, ref in SOURCE_REFS.items():
        data[sid] = read(ref)
        sources[sid] = {"ref": ref, "sha256": digest(data[sid]), "bytes": len(data[sid])}
    inventory = inventory_records(data["inventory"])
    corpora, reports = {}, []
    for cid, (edition, model, _) in CORPUS_MODELS.items():
        system, product = edition.split("-")
        record = inventory[edition]["manifest"]
        identity = {"product": int(product), "system": system, "build": record["build"], "layer": "mw"}
        manifest = {"state": "recorded-metadata", "source": "inventory", "record": record}
        facts = {}
        for row in FACTS:
            column = {"Mémoire embarquée annoncée": 3, "Rapports décrits par le modèle": 2}.get(row)
            provenance = None if column is None else {
                "source": "comparison", "locator": {"header": "Édition", "row": model,
                                                     "column": column, "key_column": 1}}
            facts[row] = {"state": "not-observed" if provenance is None else "reported-document",
                          "value": None if provenance is None else table_cell(data["comparison"], **provenance["locator"]),
                          "provenance": provenance}
        capabilities = dict.fromkeys(CAPABILITIES, "not-demonstrated")
        corpora[cid] = {"identity": identity, "build_evidence": {"source": "inventory", "edition": edition},
                        "manifest": manifest, "facts": facts, "capabilities": capabilities}
        reports.append({"id": cid, "identity": identity, "manifest": manifest,
                        "facts": [{"id": fid, "identity": identity, **fact} for fid, fact in facts.items()],
                        "capabilities": capabilities})
    return {"schema": 2, "sources": sources, "corpora": corpora}, {"schema": 2, "corpora": reports}


if __name__ == "__main__":
    catalog, report = prepare(HERE.parent)
    for name, obj in [("catalog.json", catalog), ("observations.json", report)]:
        (HERE / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (HERE / "catalog.sha256").write_text(digest((HERE / "catalog.json").read_bytes()) + "\n", encoding="ascii")
