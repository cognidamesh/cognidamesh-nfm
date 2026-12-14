#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Build and validate Hugging Face Parquet files from exported JSONL records."""

import argparse
import json
import re
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

SCHEMA = pa.schema(
    [
        pa.field("id", pa.string(), nullable=False),
        pa.field("lang", pa.string(), nullable=False),
        pa.field("kind", pa.string(), nullable=False),
        pa.field("section", pa.string(), nullable=False),
        pa.field("slug", pa.string(), nullable=False),
        pa.field("title", pa.string(), nullable=False),
        pa.field("category", pa.string(), nullable=True),
        pa.field("category_label", pa.string(), nullable=True),
        pa.field("evidence_level", pa.string(), nullable=True),
        pa.field("evidence_level_label", pa.string(), nullable=True),
        pa.field("claim_reviewed", pa.string(), nullable=True),
        pa.field("evidence_reason", pa.string(), nullable=True),
        pa.field("summary", pa.string(), nullable=False),
        pa.field("keywords", pa.list_(pa.string()), nullable=False),
        pa.field("updated", pa.string(), nullable=False),
        pa.field("reading_time", pa.string(), nullable=False),
        pa.field("author", pa.string(), nullable=False),
        pa.field("license", pa.string(), nullable=False),
        pa.field("order", pa.int64(), nullable=True),
        pa.field("url", pa.string(), nullable=False),
        pa.field("markdown_url", pa.string(), nullable=False),
        pa.field("nofakemed_url", pa.string(), nullable=True),
        pa.field("body_markdown", pa.string(), nullable=False),
        pa.field("full_markdown", pa.string(), nullable=False),
        pa.field("source_path", pa.string(), nullable=False),
        pa.field("sha256", pa.string(), nullable=False),
    ]
)

EXPECTED_KEYS = [field.name for field in SCHEMA]
EXPECTED_KEY_SET = set(EXPECTED_KEYS)
NON_NULLABLE_STRING_FIELDS = [
    "id",
    "lang",
    "kind",
    "section",
    "slug",
    "title",
    "summary",
    "updated",
    "reading_time",
    "author",
    "license",
    "url",
    "markdown_url",
    "body_markdown",
    "full_markdown",
    "source_path",
    "sha256",
]
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def validate_records(records: list[dict]) -> None:
    if not records:
        raise ValueError("Input JSONL contains 0 records.")

    seen_ids: set[str] = set()
    counts = {
        ("sheet", "fr"): 0,
        ("sheet", "en"): 0,
        ("dossier", "fr"): 0,
        ("dossier", "en"): 0,
    }

    for idx, rec in enumerate(records, start=1):
        if not isinstance(rec, dict):
            raise ValueError(f"Record #{idx} is not a JSON object.")

        keys = set(rec.keys())
        if keys != EXPECTED_KEY_SET:
            missing = sorted(EXPECTED_KEY_SET - keys)
            extra = sorted(keys - EXPECTED_KEY_SET)
            raise ValueError(
                f"Record #{idx} key mismatch (missing={missing}, extra={extra})."
            )

        for field in NON_NULLABLE_STRING_FIELDS:
            val = rec[field]
            if not isinstance(val, str) or not val.strip():
                raise ValueError(
                    f"Record #{idx} ({rec.get('id')}) has invalid non-null string '{field}'."
                )

        if rec["lang"] not in {"fr", "en"}:
            raise ValueError(f"Record #{idx} invalid lang: {rec['lang']!r}")
        if rec["kind"] not in {"sheet", "dossier"}:
            raise ValueError(f"Record #{idx} invalid kind: {rec['kind']!r}")
        if rec["section"] not in {"fiches", "dossiers"}:
            raise ValueError(f"Record #{idx} invalid section: {rec['section']!r}")

        expected_section = "fiches" if rec["kind"] == "sheet" else "dossiers"
        if rec["section"] != expected_section:
            raise ValueError(
                f"Record #{idx} kind/section mismatch: {rec['kind']} vs {rec['section']}"
            )

        expected_id = f"{rec['lang']}/{rec['section']}/{rec['slug']}"
        if rec["id"] != expected_id:
            raise ValueError(
                f"Record #{idx} id mismatch: {rec['id']!r} != {expected_id!r}"
            )
        if rec["id"] in seen_ids:
            raise ValueError(f"Duplicate id detected: {rec['id']!r}")
        seen_ids.add(rec["id"])

        kw = rec["keywords"]
        if not isinstance(kw, list) or not all(isinstance(k, str) for k in kw):
            raise ValueError(f"Record #{idx} ({rec['id']}) invalid keywords list.")

        if not ISO_DATE_RE.match(rec["updated"]):
            raise ValueError(
                f"Record #{idx} ({rec['id']}) invalid updated date: {rec['updated']!r}"
            )
        if not SHA256_RE.match(rec["sha256"]):
            raise ValueError(
                f"Record #{idx} ({rec['id']}) invalid sha256: {rec['sha256']!r}"
            )

        order_val = rec["order"]
        if order_val is not None and (isinstance(order_val, bool) or not isinstance(order_val, int)):
            raise ValueError(
                f"Record #{idx} ({rec['id']}) invalid order type: {order_val!r}"
            )

        for opt_str in (
            "category",
            "category_label",
            "evidence_level",
            "evidence_level_label",
            "claim_reviewed",
            "evidence_reason",
            "nofakemed_url",
        ):
            val = rec[opt_str]
            if val is not None and (not isinstance(val, str) or not val.strip()):
                raise ValueError(
                    f"Record #{idx} ({rec['id']}) invalid optional string '{opt_str}': {val!r}"
                )

        counts[(rec["kind"], rec["lang"])] += 1

    if counts[("sheet", "fr")] != counts[("sheet", "en")]:
        raise ValueError(
            f"FR/EN parity mismatch for sheets: fr={counts[('sheet', 'fr')]} vs en={counts[('sheet', 'en')]}"
        )
    if counts[("dossier", "fr")] != counts[("dossier", "en")]:
        raise ValueError(
            f"FR/EN parity mismatch for dossiers: fr={counts[('dossier', 'fr')]} vs en={counts[('dossier', 'en')]}"
        )
    if counts[("sheet", "fr")] == 0 or counts[("dossier", "fr")] == 0:
        raise ValueError(f"Expected non-zero sheets and dossiers, got {counts}")


def sort_key(rec: dict) -> tuple:
    order_val = rec["order"] if rec["order"] is not None else (1 << 62)
    return (rec["kind"], order_val, rec["slug"], rec["lang"])


def records_to_table(records: list[dict]) -> pa.Table:
    columns = {name: [rec[name] for rec in records] for name in EXPECTED_KEYS}
    return pa.Table.from_pydict(columns, schema=SCHEMA)


def write_and_verify(path: Path, records: list[dict]) -> int:
    table = records_to_table(records)
    pq.write_table(table, path, compression="snappy")

    reloaded = pq.read_table(path)
    if not reloaded.schema.equals(SCHEMA, check_metadata=False):
        raise AssertionError(
            f"Parquet schema mismatch in {path}:\n{reloaded.schema}\nvs expected:\n{SCHEMA}"
        )
    if reloaded.num_rows != len(records):
        raise AssertionError(
            f"Parquet row count mismatch in {path}: {reloaded.num_rows} != {len(records)}"
        )
    for field in SCHEMA:
        if not field.nullable:
            null_count = reloaded.column(field.name).null_count
            if null_count != 0:
                raise AssertionError(
                    f"Non-nullable column '{field.name}' in {path} has {null_count} nulls"
                )
    return reloaded.num_rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Cognidamesh-NFM Parquet splits.")
    parser.add_argument("--input", required=True, help="Path to input JSONL records.")
    parser.add_argument("--output-dir", required=True, help="Directory for output Parquet files.")
    args = parser.parse_args()

    input_path = Path(args.input)
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    records: list[dict] = []
    with input_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            stripped = line.strip()
            if not stripped:
                continue
            records.append(json.loads(stripped))

    validate_records(records)
    records.sort(key=sort_key)

    splits = {
        "all.parquet": records,
        "fiches-fr.parquet": [r for r in records if r["kind"] == "sheet" and r["lang"] == "fr"],
        "fiches-en.parquet": [r for r in records if r["kind"] == "sheet" and r["lang"] == "en"],
        "dossiers-fr.parquet": [r for r in records if r["kind"] == "dossier" and r["lang"] == "fr"],
        "dossiers-en.parquet": [r for r in records if r["kind"] == "dossier" and r["lang"] == "en"],
    }

    written_counts: dict[str, int] = {}
    for filename, subset in splits.items():
        if not subset:
            raise ValueError(f"Split {filename} is empty.")
        written_counts[filename] = write_and_verify(output_dir / filename, subset)

    split_sum = (
        written_counts["fiches-fr.parquet"]
        + written_counts["fiches-en.parquet"]
        + written_counts["dossiers-fr.parquet"]
        + written_counts["dossiers-en.parquet"]
    )
    if split_sum != written_counts["all.parquet"]:
        raise AssertionError(
            f"Split sum {split_sum} does not match all.parquet {written_counts['all.parquet']}"
        )

    print(
        "✓ Parquet files built and verified: "
        f"all={written_counts['all.parquet']}, "
        f"fiches-fr={written_counts['fiches-fr.parquet']}, "
        f"fiches-en={written_counts['fiches-en.parquet']}, "
        f"dossiers-fr={written_counts['dossiers-fr.parquet']}, "
        f"dossiers-en={written_counts['dossiers-en.parquet']}"
    )


if __name__ == "__main__":
    main()
