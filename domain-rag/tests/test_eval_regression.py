from __future__ import annotations

import json
from pathlib import Path

from domainrag.cli import main
from domainrag.evals import load_dataset, run_eval

DATASET = Path(__file__).resolve().parents[1] / "evals" / "dataset.northfield.jsonl"


def test_northfield_retrieval_regression(index):
    report = run_eval(load_dataset(DATASET), index.retriever, k=3)
    summary = report["summary"]
    assert summary["cases"] == 34
    assert summary["retrieval_labeled_cases"] == 24
    assert summary["unanswerable_cases"] == 10
    assert summary["hit@3"] >= 0.95
    assert summary["mrr"] >= 0.90
    assert summary["unanswerable_no_context_rate"] >= 0.60
    assert 0 <= summary["retrieval_ms"]["p50"] <= summary["retrieval_ms"]["p95"]
    assert "answerable_accuracy" not in summary, "offline retrieval does not score model answers"


def test_cli_gate_fails_and_keeps_debug_report(index, monkeypatch, tmp_path, capsys):
    monkeypatch.setenv("DOMAINRAG_DB", str(index.settings.db_path))
    monkeypatch.setenv("DOMAINRAG_DOCS_DIR", str(index.settings.docs_dir))
    monkeypatch.setenv("DOMAINRAG_EMBEDDER", "hash")
    dataset = tmp_path / "missing-source.jsonl"
    dataset.write_text(
        json.dumps({"id": "missing", "question": "What does F28 mean?", "expected_sources": ["missing.md"]}),
        encoding="utf-8",
    )
    out = tmp_path / "report.json"
    assert main(["eval", str(dataset), "-k", "3", "--min-hit-rate", "0.95", "--out", str(out)]) == 1
    assert json.loads(out.read_text(encoding="utf-8"))["summary"]["hit@3"] == 0.0
    assert "hit@3 gate failed" in capsys.readouterr().err


def test_cli_gate_rejects_a_dataset_with_no_labeled_retrieval_cases(index, monkeypatch, tmp_path):
    monkeypatch.setenv("DOMAINRAG_DB", str(index.settings.db_path))
    monkeypatch.setenv("DOMAINRAG_DOCS_DIR", str(index.settings.docs_dir))
    monkeypatch.setenv("DOMAINRAG_EMBEDDER", "hash")
    dataset = tmp_path / "unlabeled.jsonl"
    dataset.write_text(
        '{"id":"unrelated","question":"What are the rules of tennis?","answerable":false}', encoding="utf-8"
    )
    assert main(["eval", str(dataset), "--min-hit-rate", "0"]) == 1
