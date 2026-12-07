"""The mixed GGA/GGA+U/R2SCAN functional is not offered by either edition.

Materials Project mixes the functionals per chemical system, so entries of that thermo
type from different systems are on different energy scales and give wrong convex hulls.
"""
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.models.requests import DiagramRequest
from app.services.materials_client import MaterialsProjectClient
from phasecore import FUNCTIONAL_THERMO_TYPES, generate_diagram
from scripts import build_static_data as build
from tests.phasecore_data import make_dataset, make_entries

MIXED = "GGA_GGA_U_R2SCAN"


def test_api_request_rejects_mixed_functional():
    """The server API model refuses the mixed functional."""
    with pytest.raises(ValidationError):
        DiagramRequest(f=["Fe2O3", "Al2O3"], functional=MIXED)


def test_materials_client_rejects_mixed_functional():
    """The Materials Project client has no thermo type mapping for it."""
    with pytest.raises(ValueError):
        MaterialsProjectClient("dummy_key").get_functional_mapping(MIXED)


def test_server_page_does_not_offer_mixed_functional():
    """The server page lists only the supported functionals."""
    html = TestClient(app).get("/").text
    assert f'value="{MIXED}"' not in html
    assert 'value="GGA_GGA_U"' in html
    assert 'value="R2SCAN"' in html


def test_phasecore_rejects_mixed_functional():
    """The static calculation core refuses the mixed functional."""
    assert MIXED not in FUNCTIONAL_THERMO_TYPES
    with pytest.raises(ValueError, match="Unsupported functional"):
        generate_diagram(make_dataset(make_entries()), ["Fe2O3", "Al2O3"], 0, 0.2, MIXED)


def test_static_data_script_does_not_download_mixed_functional():
    """The static data download covers only the supported functionals."""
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
