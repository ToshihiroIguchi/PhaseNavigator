"""Tests for the browser helpers in static/js/utils.js (run with Node.js when available)."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

UTILS_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "utils.js"
UI_JS = Path(__file__).resolve().parent.parent / "static" / "js" / "ui.js"

NODE = shutil.which("node")


def run_utils(expression: str):
    """
    Evaluate a JavaScript expression with the functions of utils.js in scope.

    Args:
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
        [NODE, "-e", script, str(UTILS_JS), expression],
        capture_output=True, text=True, check=True, timeout=30,
    )
    return json.loads(result.stdout)


@pytest.mark.skipif(NODE is None, reason="Node.js is not installed")
@pytest.mark.parametrize(
    "text,expected",
    [("0", 0.0), ("0.0", 0.0), ("0.35", 0.35), ("2", 2.0), ("", 0.2), ("abc", 0.2)],
)
def test_energy_cutoff_of_zero_is_kept(text, expected):
    """An energy cutoff of 0 is a valid choice and must not fall back to the default."""
    assert run_utils(f"parseEnergyCutoff({json.dumps(text)})") == pytest.approx(expected)


def test_form_reads_the_energy_cutoff_through_the_helper():
    """The submit handler uses parseEnergyCutoff instead of a falsy `|| default` fallback."""
    source = UI_JS.read_text(encoding="utf-8")

    assert "parseEnergyCutoff(this.elements.eCutInput.value)" in source
    assert "parseFloat(this.elements.eCutInput.value) ||" not in source
