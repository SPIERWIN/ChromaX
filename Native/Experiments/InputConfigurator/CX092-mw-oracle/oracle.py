"""Oracle documentaire MW indépendant. Ne charge ni n'exécute de code fournisseur."""
import argparse
import csv
import io
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit


class Refusal(ValueError):
    pass


def require(condition, reason):
    if not condition:
        raise Refusal(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def strict_json(data):
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, "duplicate-json-key")
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs,
                      parse_constant=lambda _: require(False, "nonfinite-json"))


def table_cell(data, header, row, column, key_column=0):
    lines = data.decode("utf-8").splitlines()
    heads = [i for i, line in enumerate(lines) if line.startswith("| " + header + " |")]
    require(len(heads) == 1, "ambiguous-table")
    cells = []
    for line in lines[heads[0] + 2:]:
        if not line.startswith("|"):
            break
        values = [v.strip() for v in line.strip("|").split("|")]
        require(type(key_column) is int and 0 <= key_column < len(values), "bad-key-column")
        if values[key_column] == row:
            require(type(column) is int and 0 <= column < len(values) and column != key_column, "bad-column")
            cells.append(values[column])
    require(len(cells) == 1, "ambiguous-row")
    return cells[0]


SOURCE_REFS = {
    "comparison": "CX041-port/README.fr.md",
    "inventory": "CX041-port/mw-sources.tsv",
}
CORPUS_MODELS = {
    "W542": ("windows-542", "542 — Ornata Chroma", "Windows"),
    "W647": ("windows-647", "647 — BlackWidow V4", "Windows et Mac"),
    "M647": ("mac-647", "647 — BlackWidow V4", "Windows et Mac"),
    "W688": ("windows-688", "688 — Huntsman V3 Pro Mini", "Windows et Mac"),
    "M688": ("mac-688", "688 — Huntsman V3 Pro Mini", "Windows et Mac"),
}
FACTS = (
    "Famille d'entrée", "Mémoire embarquée annoncée", "Rapports décrits par le modèle",
    "Mappings particuliers", "Mappings firmware par défaut, export littéral", "Profil neuf",
)
CAPABILITIES = ("native-admission", "key-mapping", "macro", "text", "obm", "analog")


def fixture_reader(root):
    root = Path(root).resolve(strict=True)
    require(root.is_dir(), "invalid-fixture-root")

    def read(ref):
        require(ref in SOURCE_REFS.values(), "unapproved-fixture-reference")
        path = root / ref
        require(path.resolve(strict=True) == path and path.is_file(), "fixture-path-not-regular")
        return path.read_bytes()
    return read


def inventory_records(data):
    """Lire les métadonnées publiées ; ni récupération ni attestation des octets."""
    fields = ["edition", "build", "role", "octets", "sha256", "url"]
    reader = csv.DictReader(io.StringIO(data.decode("utf-8")), delimiter="\t")
    require(reader.fieldnames == fields, "inventory-header")
    known = {value[0] for value in CORPUS_MODELS.values()}
    grouped = {edition: {} for edition in known}
    urls = set()
    for row in reader:
        require(set(row) == set(fields) and all(isinstance(v, str) for v in row.values()),
                "inventory-row")
        edition = row["edition"]
        require(edition in known, "inventory-edition")
        system, product = edition.split("-")
        expected_roles = {"index", "manifest", "main", "onLoad", "cycle", "peer"}
        if system == "mac":
            expected_roles.add("webpack")
        role = row["role"]
        require(role in expected_roles and role not in grouped[edition], "inventory-role")
        require(re.fullmatch(r"[0-9]{10}", row["build"]) is not None, "inventory-build")
        require(row["octets"].isascii() and row["octets"].isdigit() and int(row["octets"]) > 0,
                "inventory-size")
        require(re.fullmatch(r"[0-9a-f]{64}", row["sha256"]) is not None, "inventory-hash")
        url = urlsplit(row["url"])
        host = {"mac": "apps-mac.razer.com", "windows": "apps.razer.com"}[system]
        prefix = f"/synapse/products/{product}/mw/"
        require(url.scheme == "https" and url.netloc == host and not url.query and not url.fragment
                and url.path.startswith(prefix) and row["url"] not in urls, "inventory-url")
        leaf = url.path[len(prefix):]
        require(re.fullmatch(r"[A-Za-z0-9.]+", leaf) is not None, "inventory-leaf")
        expected_filename = {"index": "index.html", "manifest": "manifest.json", "webpack": "webpackManifest.json"}
        if role in expected_filename:
            require(leaf == expected_filename[role], "inventory-role-filename")
        else:
            require(leaf.endswith(".js"), "inventory-role-filename")
        urls.add(row["url"])
        grouped[edition][role] = row
    for edition, rows in grouped.items():
        roles = {"index", "manifest", "main", "onLoad", "cycle", "peer"}
        if edition.startswith("mac-"):
            roles.add("webpack")
        require(set(rows) == roles and len({r["build"] for r in rows.values()}) == 1,
                "inventory-coverage")
    return grouped


def verify(catalog_bytes, trusted_hash, report, read):
    """Le verrou est fourni hors du rapport, jamais accepté depuis les déclarations."""
    require(digest(catalog_bytes) == trusted_hash, "catalog-hash-changed")
    catalog = strict_json(catalog_bytes)
    require(catalog["schema"] == 2 and report["schema"] == 2, "schema")
    require(set(catalog["sources"]) >= set(SOURCE_REFS), "source-coverage")
    for sid, ref in SOURCE_REFS.items():
        require(catalog["sources"][sid]["ref"] == ref, "source-reference")
    sources = {}
    for sid, pin in catalog["sources"].items():
        data = read(pin["ref"])
        require(len(data) == pin["bytes"] and digest(data) == pin["sha256"],
                "source-hash-changed:" + sid)
        sources[sid] = data
    inventory = inventory_records(sources["inventory"])
    require(set(catalog["corpora"]) == set(CORPUS_MODELS), "catalog-corpus-coverage")
    require(set(report) == {"schema", "corpora"}, "report-fields")
    require(type(report["corpora"]) is list, "corpora-type")
    ids = [item["id"] for item in report["corpora"]]
    require(len(ids) == len(set(ids)) and set(ids) == set(catalog["corpora"]),
            "corpus-coverage")
    output = []
    for item in report["corpora"]:
        require(set(item) == {"id", "identity", "manifest", "facts", "capabilities"},
                "corpus-fields")
        corpus = catalog["corpora"][item["id"]]
        require(item["identity"] == corpus["identity"], "identity-mismatch:" + item["id"])
        identity = corpus["identity"]
        edition, model, edition_label = CORPUS_MODELS[item["id"]]
        record = inventory[edition]["manifest"]
        system, product = edition.split("-")
        require(identity == {"product": int(product), "system": system, "build": record["build"],
                             "layer": "mw"}, "build-provenance")
        require(corpus["build_evidence"] == {"source": "inventory", "edition": edition},
                "build-provenance")
        require(table_cell(sources["comparison"], "Édition", model, 0, key_column=1)
                == edition_label, "identity-provenance")
        require(item["manifest"] == corpus["manifest"], "manifest-mismatch")
        manifest = corpus["manifest"]
        require(manifest == {"state": "recorded-metadata", "source": "inventory", "record": record},
                "manifest-provenance")
        # No successful HTTP response or vendor bytes are asserted by this TSV.
        facts = corpus["facts"]
        require(type(item["facts"]) is list, "facts-type")
        names = [f["id"] for f in item["facts"]]
        require(len(names) == len(set(names)) and set(names) == set(facts), "fact-coverage")
        for claim in item["facts"]:
            fact = facts[claim["id"]]
            require(set(claim) == {"id", "identity", "state", "value", "provenance"}, "fact-fields")
            require(claim["identity"] == identity, "fact-identity-mismatch")
            require(claim["provenance"] == fact["provenance"], "fact-provenance-mismatch")
            require(claim["state"] == fact["state"] and claim["value"] == fact["value"],
                    "fact-assertion-mismatch")
            if fact["state"] == "not-observed":
                require(fact["value"] is None and fact["provenance"] is None, "unobserved-is-not-zero")
                continue
            provenance = fact["provenance"]
            data = sources[provenance["source"]]
            if fact["state"] == "reported-document":
                require(table_cell(data, **provenance["locator"]) == fact["value"], "document-fact-mismatch")
            elif fact["state"] == "zero-occurrence":
                # Seulement sur une source explicitement épinglée et un motif déclaré.
                # Aucune extrapolation à d'autres chunks, builds ou au matériel.
                require(provenance["scope"] == "whole-pinned-file" and
                        type(fact["value"]) is int and fact["value"] == 0, "zero-scope")
                literal = provenance["literal"].encode("ascii")
                require(literal and data.count(literal) == 0, "nonzero-occurrence")
            else:
                raise Refusal("unsupported-evidence-state")
        require(item["capabilities"] == corpus["capabilities"] and
                all(v == "not-demonstrated" for v in item["capabilities"].values()),
                "capability-not-demonstrated")
        output.append({"id": item["id"], "identity": identity,
                       "manifest": manifest["state"],
                       "facts": {f["id"]: f["state"] for f in item["facts"]},
                       "capabilities": item["capabilities"]})
    return {"verdict": "documentary-consistent", "raw_vendor_bytes_verified": False,
            "corpora": output}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, required=True)
    parser.add_argument("--catalog-sha256", required=True)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--fixtures", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args()
    try:
        result = verify(args.catalog.read_bytes(), args.catalog_sha256,
                        strict_json(args.report.read_bytes()), fixture_reader(args.fixtures))
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (ValueError, KeyError, TypeError, IndexError, OSError) as error:
        print("REFUS: " + str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
