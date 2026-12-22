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

// Temperature conversion utilities
function kelvinToCelsius(k) {
  return k - 273.15;
}

function celsiusToKelvin(c) {
  return c + 273.15;
}

// Validation utilities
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

function validateTemperature(temp, isKelvin = true) {
  const numTemp = parseInt(temp, 10);
  
  if (numTemp === 0) return 0;
  
  if (isKelvin) {
    if (numTemp < 300 || numTemp > 2000) {
      throw new Error('Temperature must be 0 K or between 300-2000 K');
    }
  } else {
    if (numTemp < 27 || numTemp > 1727) {
      throw new Error('Temperature must be 0°C or between 27-1727°C');
    }
  }
  
  return numTemp;
}

// Format number with precision
function formatNumber(num, precision = 4) {
  if (num === null || num === undefined) return 'N/A';
  return Number(num).toFixed(precision);
}

// Clean MP ID for linking
function cleanMpId(mpId) {
  if (!mpId || mpId === 'Unknown') return mpId;
  return mpId.replace(/-r2SCAN|-GGA\+U|-GGA|-scan|-pbe|-hsesol/gi, '');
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

// Get functional suffix from MP ID
function getFunctionalSuffix(mpId) {
  if (!mpId || mpId === 'Unknown') return '';
  const match = mpId.match(/-r2SCAN|-GGA\+U|-GGA|-scan|-pbe|-hsesol/gi);
  return match ? match[0] : '';
}