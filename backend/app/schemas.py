"""Request models and the structured analysis report returned to the frontend."""

from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Language = Literal[
    "python",
    "c",
    "cpp",
    "java",
    "javascript",
    "typescript",
    "go",
    "rust",
    "csharp",
    "kotlin",
    "swift",
    "pseudocode",
]
Mode = Literal["quick", "comprehensive", "learning"]
Level = Literal["beginner", "intermediate", "advanced"]
Verdict = Literal[
    "likely_correct",
    "incorrect",
    "constraint_violation",
    "incomplete",
    "syntax_error",
    "unverified",
    "unsupported",
]
Severity = Literal["info", "low", "medium", "high"]
Category = Literal[
    "correctness",
    "syntax",
    "complexity",
    "constraint",
    "edge_case",
    "memory",
    "maintainability",
]
VizKind = Literal[
    "array", "matrix", "graph", "tree", "stack", "queue", "list", "generic"
]
VizStatus = Literal["default", "active", "visited", "done", "pruned"]
NodeKind = Literal["start", "process", "decision", "loop", "call", "return", "end"]
Assessment = Literal["handled", "fails", "unknown"]
Priority = Literal["high", "medium", "low"]


class Model(BaseModel):
    model_config = ConfigDict(extra="ignore")


class AnalyzeRequest(Model):
    language: Language
    code: str = Field(min_length=1, max_length=60000)
    problem_statement: str | None = Field(default=None, max_length=6000)
    constraints: str | None = Field(default=None, max_length=3000)
    sample_input: str | None = Field(default=None, max_length=3000)
    expected_output: str | None = Field(default=None, max_length=3000)
    mode: Mode = "comprehensive"
    level: Level = "intermediate"

    @field_validator("code")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Add source code")
        return value


class TopicRequest(Model):
    topic: str = Field(min_length=2, max_length=300)
    language: Language = "python"
    level: Level = "intermediate"
    previous_code: str | None = Field(default=None, max_length=60000)
    instruction: str | None = Field(default=None, max_length=600)

    @field_validator("topic")
    @classmethod
    def clean_topic(cls, value):
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Write an algorithm topic")
        return value

    @field_validator("instruction")
    @classmethod
    def clean_instruction(cls, value):
        if value is None:
            return None
        value = value.strip()
        return value or None

    @field_validator("previous_code")
    @classmethod
    def clean_previous(cls, value):
        if value is not None and not value.strip():
            raise ValueError("Previous code cannot be empty")
        return value

    @model_validator(mode="after")
    def refinement_pair(self):
        if self.previous_code and not self.instruction:
            raise ValueError("Add a follow-up instruction")
        if self.instruction and not self.previous_code:
            raise ValueError("A follow-up needs previous code")
        return self


class TopicDraft(Model):
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(min_length=1, max_length=800)
    language: Language
    code: str = Field(min_length=1, max_length=30000)
    problem_statement: str = Field(min_length=1, max_length=1000)
    constraints: str | None = Field(default=None, max_length=800)
    sample_input: str | None = Field(default=None, max_length=800)
    expected_output: str | None = Field(default=None, max_length=800)


class Identification(Model):
    name: str
    category: str
    paradigm: str
    purpose: str
    summary: str


class Intent(Model):
    supplied: bool
    description: str


class Correctness(Model):
    verdict: Verdict
    evidence: str
    invariants: list[str]
    termination: str
    intent: Intent


class Complexity(Model):
    variables: list[str]
    best_time: str | None
    average_time: str | None
    worst_time: str | None
    amortized_time: str | None
    auxiliary_space: str | None
    recursion_space: str | None
    output_space: str | None
    total_space: str | None
    derivation: str
    average_assumptions: str | None


class Stage(Model):
    title: str
    purpose: str
    lines: list[int]
    invariant: str | None


class Condition(Model):
    label: str
    lines: list[int]
    when_true: str
    when_false: str
    why: str


class Operation(Model):
    name: str
    complexity: str


class DataStructure(Model):
    name: str
    role: str
    variables: list[str]
    operations: list[Operation]
    assumptions: str | None
    alternatives: str | None


class FlowNode(Model):
    id: str
    label: str
    kind: NodeKind
    lines: list[int]


class FlowEdge(Model):
    source: str
    target: str
    label: str | None


class ControlFlow(Model):
    nodes: list[FlowNode]
    edges: list[FlowEdge]


class VizNode(Model):
    id: str
    label: str
    state: VizStatus


class VizEdge(Model):
    source: str
    target: str
    state: VizStatus


class Pointer(Model):
    name: str
    index: int


class VizState(Model):
    kind: VizKind
    note: str | None
    values: list[float] | None
    active_indices: list[int] | None
    pointers: list[Pointer] | None
    matrix: list[list[float]] | None
    active_cells: list[list[int]] | None
    nodes: list[VizNode] | None
    edges: list[VizEdge] | None


class Variable(Model):
    name: str
    value: str


class WalkthroughStep(Model):
    id: int
    title: str
    operation: str
    lines: list[int]
    variables: list[Variable]
    condition: str | None
    condition_result: bool | None
    change: str | None
    state: VizState
    explanation: str


class Walkthrough(Model):
    illustrative_input: str
    simplified: bool
    steps: list[WalkthroughStep]


class Finding(Model):
    severity: Severity
    category: Category
    title: str
    description: str
    evidence: str
    lines: list[int]
    impact: str
    fix: str
    counterexample: str | None


class EdgeCase(Model):
    title: str
    input: str
    expected_output: str | None
    inferred_output: str | None
    assessment: Assessment
    within_constraints: bool
    explanation: str


class Optimization(Model):
    title: str
    priority: Priority
    problem: str
    solution: str
    lines: list[int]
    original_complexity: str
    optimized_complexity: str
    tradeoffs: str
    preconditions: str
    benefit: str


class OptimizedCode(Model):
    code: str
    explanation: str


class Concept(Model):
    title: str
    body: str


class Misconception(Model):
    claim: str
    correction: str


class Quiz(Model):
    question: str
    options: list[str]
    answer_index: int
    explanation: str


class AnalysisReport(Model):
    language: str
    supported: bool
    identification: Identification
    inputs: list[str]
    outputs: list[str]
    preconditions: list[str]
    assumptions: list[str]
    correctness: Correctness
    complexity: Complexity
    stages: list[Stage]
    conditions: list[Condition]
    data_structures: list[DataStructure]
    control_flow: ControlFlow
    walkthrough: Walkthrough | None
    findings: list[Finding]
    edge_cases: list[EdgeCase]
    optimizations: list[Optimization]
    optimized_code: OptimizedCode | None
    concepts: list[Concept]
    misconceptions: list[Misconception]
    quiz: list[Quiz]
    limitations: list[str]


class Inspection(Model):
    language: str
    syntax_ok: bool | None
    functions: list[str]
    loops: int
    note: str | None


class AnalysisMeta(Model):
    model: str
    elapsed_ms: int
    repaired: bool
    chunked: bool = False
    chunks: int = 1
    inspection: Inspection
    calls: int = 0
    tokens: int = 0
    retries: int = 0
    stage_ms: dict[str, int] = Field(default_factory=dict)


class AnalysisResponse(Model):
    id: str
    report: AnalysisReport
    meta: AnalysisMeta


ChunkSymbolKind = Literal[
    "function", "method", "class", "constructor", "loop", "lambda"
]
ChunkNoteKind = Literal[
    "stage",
    "condition",
    "data_structure",
    "invariant",
    "finding",
    "edge_case",
    "complexity",
    "correctness",
    "memory",
    "other",
]


class ChunkSymbol(Model):
    name: str
    kind: ChunkSymbolKind
    lines: list[int]
    purpose: str
    time_complexity: str | None


class ChunkNote(Model):
    kind: ChunkNoteKind
    lines: list[int]
    text: str


class ChunkDigest(Model):
    """Compact facts extracted from one part of a large file."""

    first_line: int
    last_line: int
    summary: str
    symbols: list[ChunkSymbol]
    notes: list[ChunkNote]
    depends_on: list[str]


@lru_cache(maxsize=16)
def strict_schema(model: type[BaseModel]) -> dict:
    """Groq strict mode needs every property in `required` and no extra properties."""
    schema = model.model_json_schema()

    def walk(node: object) -> None:
        if isinstance(node, dict):
            if isinstance(node.get("title"), str):
                node.pop("title")
            props = node.get("properties")
            if isinstance(props, dict):
                node["required"] = list(props.keys())
                node["additionalProperties"] = False
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(schema)
    return schema


def validate_report(
    report: AnalysisReport,
    request: AnalyzeRequest | None = None,
    anchors: set[int] | None = None,
) -> list[str]:
    """Semantic checks that JSON-schema validation cannot catch."""
    errors: list[str] = []
    nodes = report.control_flow.nodes if report.control_flow else []
    if report.correctness and report.supported == (
        report.correctness.verdict == "unsupported"
    ):
        errors.append("supported contradicts verdict")
    if request:
        if report.language != request.language:
            errors.append(f"language must be {request.language}")
        limit = len(request.code.splitlines())
        for group in (
            report.stages,
            report.conditions,
            nodes,
            report.findings,
            report.optimizations,
            report.walkthrough.steps if report.walkthrough else [],
        ):
            for item in group:
                for line in item.lines:
                    if not 1 <= line <= limit or (
                        anchors is not None and line not in anchors
                    ):
                        errors.append(
                            f"{type(item).__name__} line {line} lacks source evidence"
                        )
    if len({n.id for n in nodes}) != len(nodes):
        errors.append("Duplicate control flow id")

    flow_ids = {node.id for node in nodes}
    for edge in report.control_flow.edges if report.control_flow else []:
        for end in (edge.source, edge.target):
            if end not in flow_ids:
                errors.append(f"control_flow edge references unknown node {end!r}")

    if report.walkthrough:
        for expected, step in enumerate(report.walkthrough.steps, start=1):
            if step.id != expected:
                errors.append("walkthrough step ids must be sequential")
                break
            state = step.state
            if state.pointers:
                for pointer in state.pointers:
                    if not 0 <= pointer.index < len(state.values or []):
                        errors.append(f"pointer {pointer.name!r} is outside the array")
            if state.active_indices:
                if any(
                    not 0 <= i < len(state.values or []) for i in state.active_indices
                ):
                    errors.append("active_indices outside the values array")
            ids = {node.id for node in state.nodes or []}
            if len(ids) != len(state.nodes or []) or any(
                e.source not in ids or e.target not in ids for e in state.edges or []
            ):
                errors.append("Invalid visualization node or edge")
            if state.active_cells:
                for cell in state.active_cells:
                    if len(cell) != 2 or not state.matrix:
                        errors.append("Invalid matrix coordinates")
                        continue
                    row, col = cell
                    if not (
                        0 <= row < len(state.matrix)
                        and 0 <= col < len(state.matrix[row])
                    ):
                        errors.append("active_cells outside the matrix")

    for quiz in report.quiz:
        if not 0 <= quiz.answer_index < len(quiz.options):
            errors.append("quiz answer_index does not reference an option")

    return errors
