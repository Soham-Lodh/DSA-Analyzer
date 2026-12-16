"""Lossless primary spans. Byte offsets are half-open, lines are one-based."""

import ast
import hashlib
import re

from .provider import estimate


def split_code(code, limit, language=""):
    lines = code.splitlines(keepends=True)
    starts = set()
    definitions = {}
    parser = "lines"
    if language == "python":
        try:
            tree = ast.parse(code)
            parser = "python-ast"
            for node in tree.body:
                starts.add(
                    min(
                        [node.lineno]
                        + [d.lineno for d in getattr(node, "decorator_list", [])]
                    )
                )
                if hasattr(node, "name"):
                    definitions[node.name] = node.lineno
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    for alias in node.names:
                        definitions[alias.asname or alias.name] = node.lineno
        except (SyntaxError, ValueError, RecursionError):
            pass
    if parser == "lines":
        for n, line in enumerate(lines, 1):
            match = re.match(
                r"\s*(?:(?:public|private|static|async|export)\s+)*(?:\w+\s+)(\w+)\s*(?:\(|\{)",
                line,
            )
            if match:
                definitions[match[1]] = n
                starts.add(n)
            elif n > 1 and not lines[n - 2].strip():
                starts.add(n)
    units = []
    for n, line in enumerate(lines, 1):
        start = 0
        size = 0
        for i, ch in enumerate(line):
            width = len(ch.encode())
            if (
                size + width > limit
                and i > start
                and not (ch == "\n" and line[i - 1] == "\r")
            ):
                units.append((n, line[start:i], True))
                start = i
                size = 0
            size += width
        units.append((n, line[start:], start > 0))
    chunks = []
    source_hash = hashlib.sha256(code.encode()).hexdigest()
    i = offset = 0
    while i < len(units):
        end = i
        size = 0
        boundary = None
        while end < len(units):
            n, piece, fragment = units[end]
            if end > i and n in starts and not fragment:
                boundary = end
            size += len(piece.encode())
            if size > limit and end > i:
                end = boundary or end
                break
            end += 1
        group = units[i:end]
        raw = "".join(p for _, p, _ in group)
        text = "".join(f"{n}| {piece}" for n, piece, _ in group)
        stop = offset + len(raw.encode())
        first, last = group[0][0], group[-1][0]
        links = {
            name: definitions[name]
            for name in dict.fromkeys(re.findall(r"\b\w+\b", raw))
            if name in definitions
        }
        chunks.append(
            dict(
                id=f"{source_hash}:{offset}:{stop}",
                source_hash=source_hash,
                start=offset,
                end=stop,
                first_line=first,
                last_line=last,
                text=text,
                parser=parser,
                links=links,
                estimate=estimate(text),
                partial=any(f for _, _, f in group)
                or (i > 0 and first not in starts)
                or (end < len(units) and units[end][0] not in starts),
            )
        )
        i = end
        offset = stop
    return chunks
