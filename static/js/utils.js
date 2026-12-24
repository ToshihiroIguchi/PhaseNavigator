/**
 * Utility functions
 */

// Inline SVG icons (stroke style) used instead of emoji. Each entry is a list of path data.
const ICON_PATHS = {
  alert: [
    'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
    'M12 9v4',
    'M12 17h.01'
  ]
};

/**
 * Create a small inline SVG icon.
 * @param {string} name - Key of ICON_PATHS.
 * @returns {SVGElement} A decorative icon (hidden from assistive technology).
 */
function createIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  (ICON_PATHS[name] || []).forEach((d) => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  });
  return svg;
}

// Range and slider step of the finite-temperature model per unit. The kelvin limits match
// phasecore/tables.py; the Celsius limits are the same temperatures in whole degrees.
const TEMPERATURE_LIMITS = {
  K: { min: 300, max: 2000, step: 10 },
  C: { min: 27, max: 1727, step: 5 }
};

/**
 * Convert kelvin to degrees Celsius.
 * @param {number} k - Temperature in kelvin.
 * @returns {number} Temperature in degrees Celsius.
 */
function kelvinToCelsius(k) {
  return k - 273.15;
}

/**
 * Convert degrees Celsius to kelvin.
 * @param {number} c - Temperature in degrees Celsius.
 * @returns {number} Temperature in kelvin.
 */
function celsiusToKelvin(c) {
  return c + 273.15;
}

/**
 * Limit a temperature to the range of the finite-temperature model.
 * @param {number} value - Temperature in the given unit.
 * @param {string} unit - Key of TEMPERATURE_LIMITS.
 * @returns {number} The nearest temperature inside the range.
 */
function clampTemperature(value, unit) {
  const { min, max } = TEMPERATURE_LIMITS[unit];
  return Math.min(max, Math.max(min, value));
}

// Separators accepted between formulas: , (ASCII), U+FF0C, U+3001, ; and U+FF1B.
// Whitespace is NOT a separator; it is rejected inside a formula (see below).
const FORMULA_SEPARATORS = /[,，、;；]/;

/**
 * Split and validate the formula input. Each formula is checked again by phasecore/formula.py.
 * @param {string} formulasText - Raw text from the formula input.
 * @returns {string[]} The trimmed formulas.
 * @throws {Error} If there are too few or too many formulas, or one contains a space.
 */
function validateFormulas(formulasText) {
  const formulas = formulasText.split(FORMULA_SEPARATORS).map(f => f.trim()).filter(f => f);

  if (formulas.length < 2) {
    throw new Error('At least 2 chemical formulas are required');
  }

  if (formulas.length > 4) {
    throw new Error('Maximum 4 formulas allowed');
  }

  const withSpace = formulas.find(f => /\s/.test(f));
  if (withSpace) {
    throw new Error(`'${withSpace}' contains a space. Separate formulas with commas.`);
  }

  return formulas;
}

/**
 * Read the energy cutoff typed by the user.
 * 0 is a valid cutoff (plot stable phases only) and is kept. A truly empty field
 * falls back to the default; anything that is not a finite number is reported
 * instead of being replaced silently.
 * @param {string} text - Value of the energy cutoff input.
 * @param {Object} [options]
 * @param {boolean} [options.badInput=false] - The browser rejected what was typed
 *   (`input.validity.badInput`); a number input then reports an empty value.
 * @param {number} [options.fallback=0.2] - Cutoff used for an empty field (eV/atom).
 * @returns {number} The cutoff in eV/atom.
 * @throws {Error} If the field holds something that is not a finite number.
 */
function parseEnergyCutoff(text, { badInput = false, fallback = 0.2 } = {}) {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '' && !badInput) return fallback;
  const value = Number(trimmed);
  if (trimmed === '' || !Number.isFinite(value)) {
    throw new Error('Energy cutoff must be a number (eV/atom).');
  }
  return value;
}

/**
 * Format a number with fixed decimals.
 * @param {number|null|undefined} num - Number to format.
 * @param {number} [precision=4] - Decimal places.
 * @returns {string} The text, or "N/A" when there is no number.
 */
function formatNumber(num, precision = 4) {
  if (num === null || num === undefined) return 'N/A';
  return Number(num).toFixed(precision);
}

// Functional suffixes that Materials Project appends to material IDs.
const FUNCTIONAL_SUFFIX = /-r2SCAN|-GGA\+U|-GGA|-scan|-pbe|-hsesol/gi;

/**
 * Remove the functional suffix from an entry ID.
 * @param {string} mpId - Entry ID such as "mp-1234-GGA+U".
 * @returns {string} The ID without suffix; empty or "Unknown" values are returned as they are.
 */
function cleanMpId(mpId) {
  if (!mpId || mpId === 'Unknown') return mpId;
  return mpId.replace(FUNCTIONAL_SUFFIX, '');
}

/**
 * Build the Materials Project page address of an entry.
 * @param {string} entryId - Entry ID such as "mp-1234-GGA+U".
 * @returns {string|null} The URL, or null when the ID does not match the expected pattern.
 */
function materialUrl(entryId) {
  const cleanId = cleanMpId(entryId);
  if (!/^(mp|mvc)-\d+$/.test(cleanId || '')) return null;
  return `https://next-gen.materialsproject.org/materials/${cleanId}`;
}

/**
 * Read the functional suffix of an entry ID.
 * @param {string} mpId - Entry ID such as "mp-1234-GGA+U".
 * @returns {string} The suffix including its hyphen, or an empty string.
 */
function getFunctionalSuffix(mpId) {
  if (!mpId || mpId === 'Unknown') return '';
  const match = mpId.match(FUNCTIONAL_SUFFIX);
  return match ? match[0] : '';
}

/**
 * Explain how empirical energy corrections enter the listed phases.
 * Finite-temperature rows always carry a correction of 0 because the correction is
 * already part of the free energy, so the values cannot be used there.
 * @param {{correction: number}[]} phaseInfo - Rows of the phase table.
 * @param {number} temperature - Temperature in kelvin (0 for 0 K).
 * @returns {string} One sentence for the result summary.
 */
function describeCorrections(phaseInfo, temperature) {
  if (temperature > 0) {
    return 'Any Materials Project corrections are already part of the 0 K energies behind these free energies ' +
      'and are not listed separately.';
  }
  return phaseInfo.some((phase) => phase.correction !== 0)
    ? 'Some entries include empirical energy corrections (Materials Project compatibility scheme).'
    : 'No empirical energy corrections were applied to these entries.';
}

/**
 * Name the data snapshot a result was calculated from.
 * @param {{retrieved_at?: string, database_version?: string}} [data] - Data set metadata.
 * @returns {string} Source, database version and download date, as far as known.
 */
function describeDataSource(data) {
  const { retrieved_at: retrievedAt, database_version: version } = data || {};
  const parts = ['Materials Project'];
  if (version) parts.push(`database version ${version}`);
  if (retrievedAt) parts.push(`downloaded ${retrievedAt.slice(0, 10)}`);
  return `${parts.join(', ')}.`;
}

/**
 * Split a formula into plain and subscript parts (same rule as htmlify in phasecore/plotting.py).
 * @param {string} formula - Formula such as "Fe2O3".
 * @returns {{text: string, subscript: boolean}[]} The parts in order.
 */
function splitFormula(formula) {
  return String(formula)
    .split(/(\d+(?:\.\d+)?)/)
    .filter((text) => text !== '')
    .map((text) => ({ text, subscript: /^\d/.test(text) }));
}

/**
 * Create the page elements of a formula, with real <sub> elements for the numbers.
 * @param {string} formula - Formula such as "Fe2O3".
 * @returns {HTMLElement[]} The elements in order.
 */
function formulaNodes(formula) {
  return splitFormula(formula).map(({ text, subscript }) => {
    const node = document.createElement(subscript ? 'sub' : 'span');
    node.textContent = text;
    return node;
  });
}
