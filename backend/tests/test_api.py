import asyncio
import json
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app import service
from app.main import app
from app.schemas import AnalyzeRequest

SAMPLE = {
    "report": {
        "language": "python",
        "supported": True,
        "identification": {
            "name": "Bubble sort", "category": "Sorting",
            "paradigm": "Iterative comparison", "purpose": "Sort an array",
            "summary": "Swaps adjacent out-of-order pairs.",
        },
        "inputs": ["list arr"], "outputs": ["sorted list"], "preconditions": [],
        "assumptions": [],
        "correctness": {
            "verdict": "likely_correct", "evidence": "Sorted invariant holds.",
            "invariants": ["Suffix is sorted"], "termination": "n-1 passes",
            "intent": {"supplied": False, "description": "Sort a list"},
        },
        "complexity": {
            "variables": ["n"], "best_time": "O(n)", "average_time": "O(n^2)",
            "worst_time": "O(n^2)", "amortized_time": None, "auxiliary_space": "O(1)",
            "recursion_space": "O(1)", "output_space": "O(1)", "total_space": "O(1)",
            "derivation": "Two nested loops over n.", "average_assumptions": None,
        },
        "stages": [{"title": "Compare", "purpose": "Swap pairs", "lines": [3], "invariant": "Tail sorted"}],
        "conditions": [],
        "data_structures": [],
        "control_flow": {
            "nodes": [
                {"id": "s", "label": "start", "kind": "start", "lines": [1]},
                {"id": "e", "label": "end", "kind": "end", "lines": [4]},
            ],
            "edges": [{"source": "s", "target": "e", "label": None}],
        },
        "walkthrough": {
            "illustrative_input": "[2, 1]",
            "simplified": True,
            "steps": [{
                "id": 1, "title": "Swap", "operation": "compare", "lines": [3],
                "variables": [{"name": "i", "value": "0"}], "condition": "arr[0] > arr[1]",
                "condition_result": True, "change": "swap", "explanation": "2 > 1 so swap.",
                "state": {"kind": "array", "note": None, "values": [1, 2],
                          "active_indices": [0, 1], "pointers": [{"name": "i", "index": 0}],
                          "matrix": None, "active_cells": None, "nodes": None, "edges": None},
            }],
        },
        "findings": [], "edge_cases": [],
        "optimizations": [{
            "title": "Use sort()", "priority": "medium", "problem": "Quadratic",
            "solution": "Timsort", "lines": [1], "original_complexity": "O(n^2)",
            "optimized_complexity": "O(n log n)", "tradeoffs": "Uses O(n) space",
            "preconditions": "None", "benefit": "Faster on large inputs",
        }],
        "optimized_code": None,
        "concepts": [{"title": "Comparisons", "body": "Adjacent swaps."}],
        "misconceptions": [], "quiz": [], "limitations": [],
    },
    "meta": {
        "model": "test", "elapsed_ms": 5, "repaired": False, "chunked": False, "chunks": 1,
        "inspection": {"language": "python", "syntax_ok": True, "functions": ["bubble_sort"], "loops": 2, "note": None},
    },
    "id": "test-id",
}


@pytest.fixture
def client(monkeypatch):
    async def fake_run(_client, _settings, _request):
        from app.schemas import AnalysisResponse
        yield "stage", {"stage": "validating"}
        yield "stage", {"stage": "analyzing"}
        yield "result", AnalysisResponse.model_validate(SAMPLE)

    monkeypatch.setattr(service, "run_analysis", fake_run)
    from app import main
    monkeypatch.setattr(main.settings, "groq_api_key", "test-key")
    monkeypatch.setattr("app.provider.AsyncGroq", lambda **kw: AsyncMock())
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_languages(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert "python" in client.get("/api/languages").json()["languages"]


def test_analyze_returns_structured_report(client):
    response = client.post("/api/analyze", json={"language": "python", "code": "def f():\n    pass"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["report"]["correctness"]["verdict"] == "likely_correct"
    assert body["meta"]["inspection"]["syntax_ok"] is True


def test_rejects_unknown_language(client):
    response = client.post("/api/analyze", json={"language": "brainfuck", "code": "x"})
    assert response.status_code == 422


def test_rejects_empty_code(client):
    assert client.post("/api/analyze", json={"language": "python", "code": ""}).status_code == 422


def test_rejects_oversized_code(client):
    response = client.post("/api/analyze", json={"language": "python", "code": "x" * 70000})
    assert response.status_code == 422


def test_oversized_submission_hits_size_limit(client, monkeypatch):
    from app import main as main_module

    monkeypatch.setattr(main_module.settings, "max_total_chars", 22000)
    payload = {"language": "python", "code": "x" * 19990 + "\n", "problem_statement": "y" * 3000}
    response = client.post("/api/analyze", json=payload)
    assert response.status_code == 413, response.text


def test_rate_limit_returns_429(client):
    payload = {"language": "python", "code": "def f():\n    pass"}
    codes = [client.post("/api/analyze", json=payload).status_code for _ in range(4)]
    assert codes[:3] == [200, 200, 200]
    assert codes[3] == 429
    assert "retry-after" in client.post("/api/analyze", json=payload).headers


def test_invalid_report_is_502(client, monkeypatch):
    async def bad(_client, _settings, _request):
        raise service.AnalysisError("invalid_report", "bad", 502)

    monkeypatch.setattr(service, "analyze", bad)
    response = client.post("/api/analyze", json={"language": "python", "code": "def f():\n    pass"})
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "invalid_report"


def test_semantic_checks_catch_bad_indices():
    from app.schemas import AnalysisResponse, Pointer, validate_report

    report = AnalysisResponse.model_validate(SAMPLE).report
    report.walkthrough.steps[0].state.pointers = [Pointer(name="i", index=9)]
    assert any("outside the array" in problem for problem in validate_report(report))


def test_report_accepts_single_item_array():
    report, problems = service.parse_report(json.dumps([SAMPLE["report"]]))
    assert report.identification.name == "Bubble sort"
    assert problems == []


def test_split_code_keeps_original_line_numbers():
    code = "\n".join(f"statement {number}" for number in range(1, 31))
    chunks = service.split_code(code, 120)
    assert len(chunks) > 1
    assert chunks[0]["first_line"] == 1
    assert chunks[-1]["last_line"] == 30
    numbers = [
        int(line.split("|", 1)[0])
        for chunk in chunks
        for line in chunk["text"].splitlines()
    ]
    assert numbers == list(range(1, 31))


def test_large_code_is_read_in_parts(monkeypatch):
    from app.config import Settings
    from app.schemas import ChunkDigest

    settings = Settings(
        _env_file=None,
        groq_api_key="test-key",
        single_shot_chars=200,
        chunk_chars=300,
        max_chunks=50,
    )
    code = "\n".join(f"int value{number} = {number};" for number in range(1, 60))
    assert len(code) > settings.single_shot_chars

    async def fake_digest(_client, _settings, _request, chunk, index, total, total_lines):
        return ChunkDigest(
            first_line=chunk["first_line"],
            last_line=chunk["last_line"],
            summary=f"part {index} of {total}",
            symbols=[],
            notes=[{"kind":"stage","text":"example","lines":[n for n in (3,4) if chunk["first_line"] <= n <= chunk["last_line"]]}],
            depends_on=[],
        )

    async def fake_call(_client, _settings, _messages, _schema, _max_tokens=None):
        return json.dumps({**SAMPLE["report"], "language": "java"})

    monkeypatch.setattr(service, "digest_part", fake_digest)
    monkeypatch.setattr(service, "call_model", fake_call)

    response = asyncio.run(service.analyze(object(), settings, AnalyzeRequest(language="java", code=code)))
    assert response.meta.chunked is True
    assert response.meta.chunks == len(service.split_code(code, settings.chunk_chars))
    assert response.meta.chunks > 1


def test_stream_sends_stage_and_complete(client):
    with client.stream("POST", "/api/analyze/stream", json={"language": "python", "code": "def f():\n    pass"}) as r:
        assert r.status_code == 200
        text = "".join(r.iter_text())
    assert "event: stage" in text
    assert "event: complete" in text
    assert json.loads(text.split("event: complete\ndata: ")[1].split("\n\n")[0])["id"] == "test-id"


def test_tracked_replay_cancel_and_conflict(client):
    headers={"X-Analysis-Key":"a"*64}
    body={"language":"python","code":"x=1"}
    path="/api/analyze/stream"
    first=client.post(path,headers=headers,json=body)
    assert "id: 1" in first.text
    replay=client.post(path,headers={**headers,"Last-Event-ID":"2"},json=body)
    assert "id: 1" not in replay.text and "event: complete" in replay.text
    assert client.post(path,headers=headers,json={**body,"code":"other"}).status_code==409
    for _ in range(2):
        assert client.post("/api/jobs/cancel",headers=headers).status_code==200
    assert "event: cancelled" in client.post(path,headers=headers,json=body).text


def test_topic_endpoint_returns_draft_and_validates(client, monkeypatch):
    from app import service
    from app.schemas import TopicDraft

    draft = TopicDraft(
        title="Merge sort",
        summary="Split, sort and merge.",
        language="python",
        code="def merge_sort(a):\n    return sorted(a)",
        problem_statement="Sort a list.",
    )
    seen = []

    async def fake_topic(_client, _settings, request):
        seen.append(request)
        return draft

    monkeypatch.setattr(service, "generate_topic_code", fake_topic)
    response = client.post(
        "/api/topic",
        json={
            "topic": "merge sort",
            "language": "python",
            "level": "beginner",
            "previous_code": "def old():\n    pass",
            "instruction": "use a helper",
        },
    )
    assert response.status_code == 200, response.text
    assert response.json()["title"] == "Merge sort"
    assert seen[0].instruction == "use a helper" and seen[0].level == "beginner"
    bad = client.post("/api/topic", json={"topic": "merge sort", "previous_code": "x"})
    assert bad.status_code == 422
    assert client.post("/api/topic", json={"topic": "x"}).status_code == 422


def test_actual_body_limit(client,monkeypatch):
    from app.main import settings
    monkeypatch.setattr(settings,"analysis_max_input_bytes",20)
    response=client.post("/api/analyze",content=iter([b"x"*12,b"x"*10]))
    assert response.status_code==413 and "20 bytes" in response.text
