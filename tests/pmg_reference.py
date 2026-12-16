"""Independent pymatgen reference used to check the browser calculation core (phasecore).

It builds a ``CompoundPhaseDiagram`` from (optionally Gibbs-corrected) entries and
reports every stable phase. It lives in the tests only; pymatgen is never shipped to the browser.
"""
from typing import Any, Dict, List, Sequence

from pymatgen.analysis.phase_diagram import CompoundPhaseDiagram
from pymatgen.core import Composition
from pymatgen.entries.computed_entries import ComputedEntry, GibbsComputedStructureEntry


def _entry_id(entry: ComputedEntry) -> str:
    """
    Return the Materials Project ID of an entry.

    Args:
        entry: A pymatgen entry.

    Returns:
        The entry ID as a string, or ``"Unknown"`` when it has none.
    """
    value = getattr(entry, "entry_id", None)
    return str(value) if value is not None and str(value) != "None" else "Unknown"


def reference_phase_info(
    entries: Sequence[ComputedEntry], formulas: List[str], temperature: int
) -> List[Dict[str, Any]]:
    """
    Compute the stable phases of a compound phase diagram with pymatgen.

    Args:
        entries: All candidate entries (0 K DFT entries).
        formulas: Terminal formulas, for example ``["Fe2O3", "Al2O3"]``.
        temperature: Temperature in kelvin; above 0 the entries are converted to
            Gibbs free energies with ``GibbsComputedStructureEntry``.

    Returns:
        One dict per stable phase with the keys formula, composition,
        energy_per_atom, total_energy, formation_energy_per_atom, correction,
        entry_id, temperature and num_atoms.
    """
    elements = sorted({el.symbol for f in formulas for el in Composition(f).elements})
    pool = [e for e in entries if {el.symbol for el in e.composition.elements} <= set(elements)]
    if temperature > 0:
        pool = GibbsComputedStructureEntry.from_entries(pool, temp=temperature)
    diagram = CompoundPhaseDiagram(pool, [Composition(f) for f in formulas], normalize_terminal_compositions=True)

    rows = []
    for stable in diagram.stable_entries:
        original = stable.original_entry
        composition = original.composition
        rows.append({
            "formula": composition.reduced_formula,
            "composition": str(composition),
            "energy_per_atom": round(stable.energy_per_atom, 4),
            "total_energy": round(stable.energy, 4),
            "formation_energy_per_atom": round(diagram.get_form_energy_per_atom(stable), 4),
            "correction": round(getattr(stable, "correction", getattr(original, "correction", 0)), 4),
            "entry_id": _entry_id(original),
            "temperature": temperature,
            "num_atoms": composition.num_atoms,
        })
    return rows
