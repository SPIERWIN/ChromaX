"""Neutralise huit gardes du code ORIGINAL en mémoire, puis exige leur détection."""
import copy
from pathlib import Path

from test_oracle import CATALOG, CATALOG_BYTES, LOCK, REPORT, SOURCE_BYTES, changed, check


def detect():
    source = Path(__file__).with_name("oracle.py").read_text()
    facts = copy.deepcopy(REPORT)
    facts["corpora"][0]["facts"] = []
    altered_sources = copy.deepcopy(SOURCE_BYTES)
    ref = CATALOG["sources"]["comparison"]["ref"]
    altered_sources[ref] = altered_sources[ref].replace(b"Analyse", b"AnXlyse", 1)
    assert altered_sources[ref] != SOURCE_BYTES[ref]
    mutations = [
        ("identity", 'item["identity"] == corpus["identity"]',
         {"report": changed(1, identity=REPORT["corpora"][2]["identity"])}),
        ("fact-identity", 'claim["identity"] == identity',
         {"report": changed(0, 2, identity=REPORT["corpora"][2]["identity"])}),
        ("manifest", 'item["manifest"] == corpus["manifest"]',
         {"report": changed(0, manifest={"state": "not-observed"})}),
        ("provenance", 'claim["provenance"] == fact["provenance"]',
         {"report": changed(0, 2, provenance=None)}),
        ("assertion", 'claim["state"] == fact["state"] and claim["value"] == fact["value"]',
         {"report": changed(1, 0, state="zero-occurrence", value=0)}),
        ("capability", 'item["capabilities"] == corpus["capabilities"] and\n                all(v == "not-demonstrated" for v in item["capabilities"].values())',
         {"report": changed(4, capabilities=dict(REPORT["corpora"][4]["capabilities"], analog="demonstrated"))}),
        ("source-hash", 'len(data) == pin["bytes"] and digest(data) == pin["sha256"]',
         {"source_bytes": altered_sources}),
        ("catalog-lock", 'digest(catalog_bytes) == trusted_hash',
         {"catalog_bytes": CATALOG_BYTES + b" "}),
    ]
    for name, needle, args in mutations:
        assert source.count(needle) == 1, name
        namespace = {"__name__": "cx092_original_mutant"}
        exec(compile(source.replace(needle, "True"), "cx092-original-double", "exec"), namespace)
        # Le contre-exemple doit être refusé par l'original et accepté par le mutant.
        try:
            check(**args)
        except ValueError:
            pass
        else:
            raise AssertionError("Original n'a pas détecté " + name)
        result = check(verifier=namespace["verify"], **args)
        assert result["verdict"] == "documentary-consistent", name
        print("DETECTED " + name)
    print(f"{len(mutations)}/{len(mutations)} mutants détectés, doubles en mémoire")


if __name__ == "__main__":
    detect()
