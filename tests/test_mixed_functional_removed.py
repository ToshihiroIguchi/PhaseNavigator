"""The mixed GGA/GGA+U/R2SCAN functional is not offered.

Materials Project mixes the functionals per chemical system, so entries of that thermo
type from different systems are on different energy scales and give wrong convex hulls.
"""
import pytest

from phasecore import FUNCTIONAL_THERMO_TYPES, generate_diagram
from scripts import build_static_data as build
from scripts.build_static_site import render_index
from tests.phasecore_data import make_dataset, make_entries

MIXED = "GGA_GGA_U_R2SCAN"


def test_page_does_not_offer_mixed_functional():
    """The page lists only the supported functionals."""
    html = render_index()
    assert f'value="{MIXED}"' not in html
    assert 'value="GGA_GGA_U"' in html
    assert 'value="R2SCAN"' in html


def test_phasecore_rejects_mixed_functional():
    """The calculation core refuses the mixed functional."""
    assert MIXED not in FUNCTIONAL_THERMO_TYPES
    with pytest.raises(ValueError, match="Unsupported functional"):
        generate_diagram(make_dataset(make_entries()), ["Fe2O3", "Al2O3"], 0, 0.2, MIXED)


def test_static_data_script_does_not_download_mixed_functional():
    """The data download covers only the supported functionals."""
    assert set(build.DATASETS) == {"GGA_GGA_U", "R2SCAN"}


def test_retired_data_files_are_removed(tmp_path):
    """Re-running the data download deletes the file of the retired mixed functional."""
    retired = tmp_path / "entries_gga_ggau_r2scan.json.gz"
    kept = tmp_path / "entries_gga_ggau.json.gz"
    retired.write_bytes(b"old")
    kept.write_bytes(b"current")

    assert build.remove_retired_files(tmp_path, log=lambda _msg: None) == [retired.name]
    assert not retired.exists()
    assert kept.read_bytes() == b"current"
    assert build.remove_retired_files(tmp_path, log=lambda _msg: None) == []
