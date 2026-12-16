"""Non-executing static inspection. Only Python is parsed; other languages are
left to the model, so syntax_ok stays null there."""

import ast

from .schemas import Inspection


def inspect(language: str, code: str) -> Inspection:
    if language != "python":
        return Inspection(
            language=language,
            syntax_ok=None,
            functions=[],
            loops=0,
            note="Syntax not checked locally for this language; the model reviewed it.",
        )
    try:
        tree = ast.parse(code)
    except (ValueError, RecursionError):
        return Inspection(language=language, syntax_ok=None, functions=[], loops=0, note="Parser depth limit reached.")
    except SyntaxError as exc:
        return Inspection(
            language=language,
            syntax_ok=False,
            functions=[],
            loops=0,
            note=f"Python parser rejected line {exc.lineno}: {exc.msg}",
        )
    functions = [n.name for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    loops = sum(1 for n in ast.walk(tree) if isinstance(n, (ast.For, ast.AsyncFor, ast.While)))
    return Inspection(language=language, syntax_ok=True, functions=functions, loops=loops, note=None)
