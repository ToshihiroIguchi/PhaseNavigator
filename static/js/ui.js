/**
 * UI management and interactions
 */

class UIManager {
  constructor() {
    this.isSubmitting = false;
    this.statusTimer = null;
    this.elements = this.initializeElements();
    this.pinBoard = new PinBoard(this.elements.plotDiv, this.elements.plotTools, this.elements.clearPinsBtn);
    this.reportPrinter = new ReportPrinter(this.elements.report, this.elements.plotDiv, this.pinBoard);
    this.displayedResult = null; // formulas and metadata of the diagram on the screen
    this.initializeEventListeners();
    this.initializeTemperatureControls();
    this.initializeEngine();
  }

  initializeElements() {
    return {
      // Form elements
      formulasInput: document.getElementById('formulas'),
      eCutInput: document.getElementById('e-cut'),
      functionalSelect: document.getElementById('functional'),
      r2scanNote: document.getElementById('r2scan-note'),
      firstRunNote: document.getElementById('first-run-note'),
      
      // Temperature controls
      tempToggle: document.getElementById('temp-toggle'),
      tempUnitButtons: Array.from(document.querySelectorAll('#temp-unit-group button[data-unit]')),
      tempControls: document.getElementById('temp-controls'),
      tempInput: document.getElementById('temp-input'),
      tempSlider: document.getElementById('temp-slider'),
      tempConversion: document.getElementById('temp-conversion'),
      finalTempInput: document.getElementById('temp'),
      
      // UI elements
      submitBtn: document.getElementById('submit-btn'),
      submitText: document.getElementById('submit-text'),
      submitLoading: document.getElementById('submit-loading'),
      plotDiv: document.getElementById('plot'),
      plotTools: document.getElementById('plot-tools'),
      clearPinsBtn: document.getElementById('clear-pins'),
      printReportBtn: document.getElementById('print-report'),
      report: document.getElementById('report'),
      messageBox: document.getElementById('message'),
      statusBox: document.getElementById('status'),
      statusText: document.getElementById('status-text'),
      statusElapsed: document.getElementById('status-elapsed'),
      emptyState: document.getElementById('empty-state'),
      
      // Phase info elements
      phaseInfoContainer: document.getElementById('phase-info'),
      phaseCount: document.getElementById('phase-count'),
      phaseSummary: document.getElementById('phase-summary'),
      phaseTableBody: document.getElementById('phase-table-body')
    };
  }

  async ensurePlotlyAvailable(maxWait = 5000) {
    const start = Date.now();
    while (typeof Plotly === 'undefined' && (Date.now() - start) < maxWait) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return typeof Plotly !== 'undefined';
  }

  initializeEventListeners() {
    // Form submission
    this.elements.submitBtn.addEventListener('click', () => this.handleSubmit());
    this.elements.printReportBtn.addEventListener('click', () => this.handlePrintReport());
    
    // Temperature controls
    this.elements.tempToggle.addEventListener('change', () => this.updateTemperatureControls());
    this.elements.tempUnitButtons.forEach((button) => {
      button.addEventListener('click', () => this.setTemperatureUnit(button.dataset.unit));
    });
    this.elements.tempSlider.addEventListener('input', () => this.syncTemperatureValues());
    this.elements.tempInput.addEventListener('input', () => this.previewTemperatureInput());
    this.elements.tempInput.addEventListener('blur', () => this.validateTemperatureInput());
    
    // Form input changes
    this.elements.formulasInput.addEventListener('input', () => this.handleFormInputChange());
    this.elements.eCutInput.addEventListener('input', () => this.handleFormInputChange());
    this.elements.functionalSelect.addEventListener('change', () => {
      this.handleFormInputChange();
      this.updateFunctionalNote();
    });
    this.updateFunctionalNote();
  }

  initializeTemperatureControls() {
    this.elements.tempControls.style.display = 'none';
    this.elements.finalTempInput.value = '0';
    this.tempUnit = 'K'; // Default is Kelvin
    this.elements.tempSlider.value = '300';
    this.elements.tempInput.value = '300';
    this.updateTemperatureConversion();
    this.updateUnitLabels(true); // Set initial active state
  }

  /**
   * Prepare the in-browser calculation engine: show which data snapshot is bundled,
   * disable the functionals that have no data, and warm up the engine once the
   * user starts typing. Errors are shown above the diagram.
   * @returns {Promise<void>} Resolves once the manifest has been applied.
   */
  async initializeEngine() {
    this.elements.formulasInput.addEventListener('focus', () => StaticEngine.preload(), { once: true });
    try {
      const manifest = await StaticEngine.loadManifest();
      const available = Object.keys(manifest.datasets || {});
      const select = this.elements.functionalSelect;
      Array.from(select.options).forEach((option) => {
        option.disabled = !available.includes(option.value);
      });
      if (select.selectedOptions[0] && select.selectedOptions[0].disabled) {
        const firstEnabled = Array.from(select.options).find((option) => !option.disabled);
        if (firstEnabled) select.value = firstEnabled.value;
      }
      // The selection may have changed above, or been restored by the browser on reload.
      this.updateFunctionalNote();

      const snapshot = document.getElementById('data-snapshot');
      if (snapshot) {
        // Each data set has its own download date, which is shown with the results.
        const version = manifest.database_version ? `Database version ${manifest.database_version}.` : '';
        const scope = Array.isArray(manifest.scope) ? `Elements covered: ${manifest.scope.join(', ')}.` : '';
        snapshot.textContent = [version, scope].filter(Boolean).join(' ');
      }
    } catch (error) {
      this.showError(error.message);
    }
  }

  /** Show the data-coverage note only while R2SCAN is selected. */
  updateFunctionalNote() {
    this.elements.r2scanNote.hidden = this.elements.functionalSelect.value !== 'R2SCAN';
  }

  updateTemperatureControls() {
    const isChecked = this.elements.tempToggle.checked;
    console.log('Temperature toggle changed to:', isChecked);
    
    this.elements.tempControls.style.display = isChecked ? 'block' : 'none';
    this.elements.finalTempInput.value = isChecked ? this.getKelvinValue() : '0';
    
    if (isChecked && !this.elements.tempInput.value) {
      this.elements.tempInput.value = '300';
      this.elements.tempSlider.value = '300';
      this.elements.finalTempInput.value = '300';
    }
    
    // Update unit buttons when controls are shown
    if (isChecked) {
      this.updateUnitLabels(this.isKelvin());
    }
  }

  /**
   * Whether the temperature input is currently in kelvin.
   * @returns {boolean} True for kelvin, false for degrees Celsius.
   */
  isKelvin() {
    return this.tempUnit !== 'C';
  }

  /**
   * Switch the temperature input between kelvin and degrees Celsius.
   * Does nothing when the requested unit is already active.
   * @param {string} unit - 'K' or 'C'.
   */
  setTemperatureUnit(unit) {
    if (unit === this.tempUnit) return;
    this.tempUnit = unit === 'C' ? 'C' : 'K';
    const isKelvin = this.isKelvin();
    this.updateTemperatureInputs(isKelvin);
    this.updateTemperatureConversion();
    this.updateUnitLabels(isKelvin);
  }

  /**
   * Convert the displayed temperature after the unit toggle was switched.
   * The input still holds the value in the PREVIOUS unit, so it is converted
   * to the new unit (isKelvin === true means we just switched to Kelvin).
   * @param {boolean} isKelvin - True when the new unit is Kelvin.
   */
  updateTemperatureInputs(isKelvin) {
    const currentValue = parseInt(this.elements.tempInput.value, 10) || (isKelvin ? 27 : 300);
    let newValue, newMin, newMax, step;

    if (isKelvin) {
      newValue = celsiusToKelvin(currentValue);
      newMin = 300;
      newMax = 2000;
      step = 10;
    } else {
      newValue = kelvinToCelsius(currentValue);
      newMin = 27;
      newMax = 1727;
      step = 5;
    }

    newValue = Math.round(Math.min(newMax, Math.max(newMin, newValue)));

    // Set the slider bounds before its value so the value is not clamped
    // against the previous unit's range.
    this.elements.tempSlider.min = newMin;
    this.elements.tempSlider.max = newMax;
    this.elements.tempSlider.step = step;
    this.elements.tempInput.min = newMin;
    this.elements.tempInput.max = newMax;
    this.elements.tempInput.step = step;
    this.elements.tempInput.value = newValue;
    this.elements.tempSlider.value = newValue;
    
    if (this.elements.tempToggle.checked) {
      this.elements.finalTempInput.value = this.getKelvinValue();
    }
  }

  /**
   * Reflect the active unit on the K / °C buttons.
   * @param {boolean} isKelvin - True when kelvin is the active unit.
   */
  updateUnitLabels(isKelvin) {
    this.elements.tempUnitButtons.forEach((button) => {
      const active = (button.dataset.unit === 'K') === isKelvin;
      button.setAttribute('aria-pressed', String(active));
    });
  }

  updateTemperatureConversion() {
    const isKelvin = this.isKelvin();
    const currentValue = parseInt(this.elements.tempInput.value, 10) || 300;
    
    let conversionText;
    if (isKelvin) {
      const celsius = Math.round(kelvinToCelsius(currentValue));
      conversionText = `= ${celsius} °C`;
    } else {
      const kelvin = Math.round(celsiusToKelvin(currentValue));
      conversionText = `= ${kelvin} K`;
    }
    
    this.elements.tempConversion.textContent = conversionText;
  }

  getKelvinValue() {
    const isKelvin = this.isKelvin();
    const currentValue = parseInt(this.elements.tempInput.value, 10) || 300;
    return isKelvin ? currentValue : Math.round(celsiusToKelvin(currentValue));
  }

  syncTemperatureValues() {
    const value = this.elements.tempSlider.value;
    this.elements.tempInput.value = value;
    if (this.elements.tempToggle.checked) {
      this.elements.finalTempInput.value = this.getKelvinValue();
    }
    this.updateTemperatureConversion();
  }

  /**
   * Update the dependent values while the user is typing, without rewriting
   * the field. Clamping here would turn the first digit of "1000" into the
   * minimum value; the range is enforced on blur by validateTemperatureInput().
   */
  previewTemperatureInput() {
    const typed = parseInt(this.elements.tempInput.value, 10);
    if (Number.isNaN(typed)) return;
    const min = this.isKelvin() ? 300 : 27;
    const max = this.isKelvin() ? 2000 : 1727;
    this.elements.tempSlider.value = Math.min(max, Math.max(min, typed));
    if (this.elements.tempToggle.checked) {
      this.elements.finalTempInput.value = this.getKelvinValue();
    }
    this.updateTemperatureConversion();
  }

  /**
   * Clamp the typed temperature to the allowed range for the current unit.
   */
  validateTemperatureInput() {
    const isKelvin = this.isKelvin();
    let value = this.elements.tempInput.value;
    
    if (value === '') {
      value = isKelvin ? '300' : '27';
    }
    
    if (isKelvin) {
      value = Math.min(2000, Math.max(300, parseInt(value, 10) || 300));
    } else {
      value = Math.min(1727, Math.max(27, parseInt(value, 10) || 27));
    }
    
    this.elements.tempInput.value = value;
    this.elements.tempSlider.value = value;
    
    if (this.elements.tempToggle.checked) {
      this.elements.finalTempInput.value = this.getKelvinValue();
    }
    
    this.updateTemperatureConversion();
  }

  handleFormInputChange() {
    // Update any UI elements that depend on form state
    console.log('Form input changed');
  }

  /**
   * Toggle the busy state of the submit button.
   * @param {boolean} isLoading - True while a request is in flight.
   */
  setLoadingState(isLoading) {
    this.isSubmitting = isLoading;
    this.elements.submitText.hidden = isLoading;
    this.elements.submitLoading.hidden = !isLoading;
    this.elements.submitBtn.disabled = isLoading;
    this.elements.printReportBtn.disabled = isLoading || !this.displayedResult;
    this.elements.submitBtn.setAttribute('aria-busy', String(isLoading));
  }

  /**
   * Show an error above the diagram. The previous diagram and phase table are
   * left untouched so a failed request does not discard earlier results.
   * The text is inserted with textContent, never parsed as HTML.
   * @param {string} message - Message to show.
   */
  showError(message) {
    const box = document.createElement('div');
    box.className = 'error-message';
    box.append(createIcon('alert'));
    const text = document.createElement('span');
    text.textContent = message;
    box.append(text);
    this.elements.messageBox.replaceChildren(box);
  }

  /** Remove any message shown by showError. */
  clearMessage() {
    this.elements.messageBox.replaceChildren();
  }

  /**
   * Show the busy panel with a running elapsed-time counter. Only real state is
   * shown (a request is in flight); no fake progress steps.
   */
  showStatus() {
    const start = Date.now();
    this.setStatusText('Fetching data and building the diagram…');
    this.elements.statusElapsed.textContent = '0 s';
    this.elements.statusBox.hidden = false;
    this.elements.plotDiv.classList.add('is-stale');
    this.statusTimer = setInterval(() => {
      this.elements.statusElapsed.textContent = `${Math.round((Date.now() - start) / 1000)} s`;
    }, 1000);
  }

  /**
   * Replace the message of the busy panel.
   * @param {string} text - New message (inserted as plain text).
   */
  setStatusText(text) {
    this.elements.statusText.textContent = text;
  }

  /** Hide the busy panel and stop the elapsed-time counter. */
  hideStatus() {
    clearInterval(this.statusTimer);
    this.statusTimer = null;
    this.elements.statusBox.hidden = true;
    this.elements.plotDiv.classList.remove('is-stale');
  }

  hidePhaseInfo() {
    this.elements.phaseInfoContainer.style.display = 'none';
  }

  /**
   * Create a table cell whose content is always treated as plain text.
   * Cells hold formulas, numbers and IDs, so browser translation is switched off
   * for them (short symbols such as "In" or "No" would be read as English words).
   * @param {string} text - Cell text.
   * @param {string} [className] - Optional CSS class list.
   * @returns {HTMLTableCellElement} The new cell.
   */
  createCell(text, className) {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.translate = false;
    td.textContent = text;
    return td;
  }

  /**
   * Create the formula cell with the numbers as subscripts, as in the diagram.
   * Real <sub> elements are used so copied text stays a plain formula.
   * @param {string} formula - Formula such as "Fe2O3".
   * @returns {HTMLTableCellElement} The new cell.
   */
  createFormulaCell(formula) {
    const td = this.createCell('', 'formula-cell');
    td.append(...formulaNodes(formula));
    return td;
  }

  /**
   * Create the energy-correction cell with an explanatory tooltip.
   * At finite temperature the correction is part of the free energy and its value is
   * not available, so a dash is shown instead of a misleading zero.
   * @param {number} correction - Energy correction in eV.
   * @param {number} temperature - Temperature of the diagram in kelvin (0 for 0 K).
   * @returns {HTMLTableCellElement} The new cell.
   */
  createCorrectionCell(correction, temperature) {
    if (temperature > 0) {
      const dash = this.createCell('–', 'energy-cell');
      dash.title = 'Not listed separately at finite temperature';
      return dash;
    }
    const td = this.createCell(formatNumber(correction, 4), 'energy-cell');
    td.title = correction !== 0
      ? 'Energy correction for DFT systematic errors'
      : 'No energy correction applied';
    return td;
  }

  /**
   * Create the Materials Project ID cell. Only IDs that match the expected
   * pattern become links; anything else is shown as plain text.
   * @param {string} entryId - Entry ID such as "mp-1234-GGA+U".
   * @returns {HTMLTableCellElement} The new cell.
   */
  createEntryIdCell(entryId) {
    const td = document.createElement('td');
    td.className = 'entry-id-cell';
    td.translate = false;
    const cleanId = cleanMpId(entryId);
    const url = materialUrl(entryId);

    if (!url) {
      td.textContent = entryId || 'Unknown';
      return td;
    }

    const suffix = getFunctionalSuffix(entryId);
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = `View ${cleanId} on Materials Project (computed with ${suffix.replace('-', '') || 'standard functional'})`;
    link.append(cleanId);
    if (suffix) {
      const small = document.createElement('span');
      small.className = 'mp-id-suffix';
      small.textContent = suffix;
      link.append(small);
    }
    td.append(link);
    return td;
  }

  displayPhaseInformation(phaseInfo, metadata) {
    // Show the container
    this.elements.phaseInfoContainer.style.display = 'block';
    
    // Update header
    this.elements.phaseCount.textContent = `(${phaseInfo.length} stable ${phaseInfo.length === 1 ? 'phase' : 'phases'})`;
    
    // Update summary
    const temp = metadata.temperature || 0;
    const tempText = temp === 0 ? '0 K' : `${temp} K (${Math.round(kelvinToCelsius(temp))} °C)`;

    const summaryLine = (label, text) => {
      const strong = document.createElement('strong');
      strong.textContent = `${label} `;
      return [strong, document.createTextNode(text)];
    };
    this.elements.phaseSummary.replaceChildren(
      ...summaryLine(
        'Calculation Details:',
        `Temperature = ${tempText}, Functional = ${metadata.functional || 'Unknown'}, ` +
        `Energy cutoff = ${metadata.e_cut || 0} eV/atom`
      ),
      document.createElement('br'),
      ...summaryLine('Energy Corrections:', describeCorrections(phaseInfo, temp)),
      document.createElement('br'),
      ...summaryLine('Data:', describeDataSource(metadata.data))
    );
    
    // Clear existing table rows
    this.elements.phaseTableBody.innerHTML = '';
    
    // Populate table
    phaseInfo.forEach((phase) => {
      const row = document.createElement('tr');
      
      // Formation energy color coding
      let formationEnergyClass = 'energy-zero';
      if (phase.formation_energy_per_atom !== null) {
        if (phase.formation_energy_per_atom > 0) {
          formationEnergyClass = 'energy-positive';
        } else if (phase.formation_energy_per_atom < 0) {
          formationEnergyClass = 'energy-negative';
        }
      }
      
      row.append(
        this.createFormulaCell(phase.formula),
        this.createCell(phase.composition),
        this.createCell(formatNumber(phase.formation_energy_per_atom, 4), `energy-cell ${formationEnergyClass}`),
        this.createCell(formatNumber(phase.energy_per_atom, 4), 'energy-cell'),
        this.createCorrectionCell(phase.correction, temp),
        this.createEntryIdCell(phase.entry_id)
      );

      this.elements.phaseTableBody.appendChild(row);
    });
    
    console.log('Phase information table displayed');
  }

  /**
   * Validate the form, calculate the diagram in the browser and render it.
   * Errors are shown above the diagram; an earlier successful result stays visible.
   */
  async handleSubmit() {
    if (this.isSubmitting) return;
    this.clearMessage();

    try {
      // Validate inputs
      const formulas = validateFormulas(this.elements.formulasInput.value);
      const eCut = parseEnergyCutoff(this.elements.eCutInput.value, {
        badInput: Boolean(this.elements.eCutInput.validity && this.elements.eCutInput.validity.badInput)
      });
      const functional = this.elements.functionalSelect.value;
      const temperature = parseInt(this.elements.finalTempInput.value, 10) || 0;

      // Lock the button before any await so a double click cannot start two calculations.
      this.setLoadingState(true);
      this.showStatus();

      const requestData = {
        f: formulas,
        temp: temperature,
        e_cut: eCut,
        functional: functional
      };

      const response = await StaticEngine.generate(requestData, (text) => this.setStatusText(text));
      this.elements.firstRunNote.hidden = true; // the engine is loaded now

      const plotData = response.plot || response;
      const phaseInfo = response.phase_info || [];
      const metadata = response.metadata || {};

      const plotlyAvailable = await this.ensurePlotlyAvailable(5000);
      if (!plotlyAvailable) {
        throw new Error('Plot library loading timeout. Please refresh the page.');
      }

      this.elements.emptyState.hidden = true;
      // The container must be visible before Plotly measures it.
      this.elements.plotDiv.hidden = false;
      // If drawing fails half way, no report may combine the new figure with the old result.
      this.displayedResult = null;
      Plotly.purge(this.elements.plotDiv);
      await Plotly.newPlot(this.elements.plotDiv, plotData.data, plotData.layout, {
        responsive: true,
        displayModeBar: true,
        modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d', 'autoScale2d'],
        displaylogo: false
      });
      this.pinBoard.attach();

      if (phaseInfo.length > 0) {
        this.displayPhaseInformation(phaseInfo, metadata);
      } else {
        this.hidePhaseInfo();
      }
      this.displayedResult = { formulas, metadata };
    } catch (error) {
      console.error('Error generating phase diagram:', error);
      this.showError(error.message || 'An error occurred while generating the phase diagram');
    } finally {
      this.hideStatus();
      this.setLoadingState(false);
    }
  }

  /**
   * Open the print dialog with a report of the displayed result. The form may have been edited
   * since then, so its current values are not used.
   */
  async handlePrintReport() {
    if (this.isSubmitting || !this.displayedResult) return;
    this.clearMessage();
    this.elements.printReportBtn.disabled = true;
    try {
      await this.reportPrinter.print(this.displayedResult.formulas, this.displayedResult.metadata);
    } catch (error) {
      console.error('Error creating the report:', error);
      this.showError('The report could not be created. Reload the page and try again.');
    } finally {
      this.elements.printReportBtn.disabled = this.isSubmitting || !this.displayedResult;
    }
  }
}

// Initialize UI manager when DOM is loaded
let uiManager;
document.addEventListener('DOMContentLoaded', () => {
  uiManager = new UIManager();
  console.log('UI Manager initialized');
});