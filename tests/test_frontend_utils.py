"""Tests for the browser helpers in static/js/utils.js (run with Node.js).

Without Node.js the behavioural tests are skipped on a developer machine but fail
in CI (when the ``CI`` environment variable is set), so the regression tests
cannot silently stop running there.
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

UTILS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "utils.js"
UI_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "ui.js"

NODE = shutil.which("node")


@pytest.fixture
def node() -> str:
    """
    Path of the Node.js executable.

    Returns:
        The executable path.

    Raises:
        pytest.fail.Exception: In CI, when Node.js is not installed.
        pytest.skip.Exception: Elsewhere, when Node.js is not installed.
    """
    if NODE is None:
        if os.environ.get("CI"):
            pytest.fail("Node.js is required in CI to run the frontend tests.")
        pytest.skip("Node.js is not installed")
    return NODE


def run_utils(node: str, expression: str):
    """
    Evaluate a JavaScript expression with the functions of utils.js in scope.

    Args:
        node: Path of the Node.js executable.
        expression: JavaScript expression whose value is JSON-serializable.

    Returns:
        The decoded JSON value of the expression.

    Raises:
        subprocess.CalledProcessError: If Node.js fails to evaluate it.
    """
    script = (
        "const fs = require('fs'); const vm = require('vm');"
        "const ctx = vm.createContext({});"
        "vm.runInContext(fs.readFileSync(process.argv[1], 'utf8'), ctx);"
        "process.stdout.write(JSON.stringify(vm.runInContext(process.argv[2], ctx)));"
    )
    result = subprocess.run(
        [node, "-e", script, str(UTILS_JS), expression],
        capture_output=True, text=True, check=True, timeout=30,
    )
    return json.loads(result.stdout)


@pytest.mark.parametrize(
    "text,expected",
    [("0", 0.0), ("0.0", 0.0), ("0.35", 0.35), (" 2 ", 2.0), ("", 0.2)],
)
def test_energy_cutoff_is_read_as_typed(node, text, expected):
    """An energy cutoff of 0 is kept; only an empty field falls back to the default."""
    assert run_utils(node, f"parseEnergyCutoff({json.dumps(text)})") == pytest.approx(expected)


@pytest.mark.parametrize(
    "call",
    [
        'parseEnergyCutoff("abc")',
        'parseEnergyCutoff("0.05.")',
        'parseEnergyCutoff("1e999")',
        'parseEnergyCutoff("", {badInput: true})',
    ],
)
def test_invalid_energy_cutoff_is_reported(node, call):
    """Malformed input raises an error instead of silently becoming the default."""
    expression = f"(() => {{ try {{ {call}; return 'no error'; }} catch (e) {{ return e.message; }} }})()"
    assert "Energy cutoff must be a number" in run_utils(node, expression)


def test_form_reads_the_energy_cutoff_through_the_helper():
    """The submit handler uses parseEnergyCutoff and passes the browser's badInput flag."""
    source = UI_JS.read_text(encoding="utf-8")

    assert "parseEnergyCutoff(this.elements.eCutInput.value, {" in source
    assert "validity.badInput" in source
    assert "parseFloat(this.elements.eCutInput.value) ||" not in source


def test_form_calculates_in_the_browser_without_an_api_key():
    """The submit handler calls the in-browser engine; no API key or server path is left."""
    ui_source = UI_JS.read_text(encoding="utf-8")
    utils_source = UTILS_JS.read_text(encoding="utf-8")

    assert "StaticEngine.generate(requestData," in ui_source
    assert not (UTILS_JS.parent / "api.js").exists()
    for removed in ("generatePhaseDiagram", "isStatic", "apiInput", "include_non_commercial"):
        assert removed not in ui_source
    for removed in ("saveApiKey", "restoreApiKey", "clearApiKey", "isValidApiKey", "localStorage"):
        assert removed not in utils_source
