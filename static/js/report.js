/**
 * Printable report of the diagram on the screen.
 *
 * The report is laid out as a normal page section and handed to the browser's print dialog,
 * which saves it as a PDF with real text, links and vector graphics. The figure uses the same
 * Plotly data, layout and pins as the screen, but is drawn again at a fixed size, so the
 * result does not depend on the size of the browser window.
 */

/**
 * Suggest a file name; browsers use the page title as the default name of the PDF.
 * @param {string[]} formulas - Terminal formulas as entered.
 * @param {{temperature: number, functional: string}} metadata - Metadata of the result.
 * @returns {string} Name without extension, free of characters that file systems reject.
 */
function reportFileName(formulas, { temperature, functional }) {
  return ['PhaseNavigator', formulas.join('-'), `${temperature || 0}K`, functional]
    .join('_')
    .replace(/[^\w.()-]+/g, '-');
}

/**
 * Choose the figure size of the report. The width matches the text width of an A4 page and
 * the height leaves room for the report header on the same page.
 * @param {Object} layout - Plotly layout of the diagram.
 * @returns {{width: number, height: number}} Size in CSS pixels.
 */
function reportFigureSize(layout) {
  if (layout.ternary) return { width: 700, height: 640 };
  return { width: 700, height: layout.scene ? 580 : 400 };
}

// Any of these events on the page shows that the user is done with the print dialog.
const REPORT_END_EVENTS = ['pointerdown', 'pointermove', 'keydown'];

/** Builds the report and opens the print dialog. */
class ReportPrinter {
  /**
   * @param {HTMLElement} container - The report section; visible only while it is printed.
   * @param {HTMLElement} plotDiv - Plotly container of the diagram on the screen.
   * @param {PinBoard} pinBoard - Pins of that diagram.
   */
  constructor(container, plotDiv, pinBoard) {
    this.container = container;
    this.plotDiv = plotDiv;
    this.pinBoard = pinBoard;
    this.pageTitle = document.title;
    this.close = this.close.bind(this);
  }

  /**
   * Build the report of the displayed result and open the print dialog.
   * @param {string[]} formulas - Terminal formulas of the displayed result.
   * @param {Object} metadata - Metadata of the displayed result.
   * @returns {Promise<void>} Resolves once the dialog has been opened.
   * @throws {Error} If the figure cannot be drawn or the browser refuses to print.
   */
  async print(formulas, metadata) {
    // Everything is copied before the first await, so the report shows one consistent result.
    const figure = this.copyFigure();
    this.fillText(formulas, metadata);
    const image = this.slot('figure');
    image.src = await this.drawFigure(figure);
    await image.decode();

    document.title = reportFileName(formulas, metadata);
    document.body.classList.add('printing-report');
    // The afterprint event is not used: mobile browsers can send it before the preview is laid
    // out, and embedded browsers without a print dialog never send it.
    REPORT_END_EVENTS.forEach((type) => window.addEventListener(type, this.close, true));
    try {
      window.print();
    } catch (error) {
      this.close();
      throw error;
    }
  }

  /** Return to the normal page after printing. */
  close() {
    REPORT_END_EVENTS.forEach((type) => window.removeEventListener(type, this.close, true));
    document.body.classList.remove('printing-report');
    document.title = this.pageTitle;
  }

  /**
   * Find a placeholder of the report template.
   * @param {string} name - Value of its data-report attribute.
   * @returns {HTMLElement} The placeholder.
   */
  slot(name) {
    return this.container.querySelector(`[data-report="${name}"]`);
  }

  /**
   * Copy the figure as it is on the screen: zoom, rotation and hidden legend groups are kept.
   * @returns {{data: Object[], layout: Object, pins: Object[]}} Independent copy and its pins.
   */
  copyFigure() {
    const layout = structuredClone(this.plotDiv.layout);
    // The pins are placed again for the size of the report.
    delete layout.annotations;
    if (layout.scene) delete layout.scene.annotations;
    Object.assign(layout, reportFigureSize(layout), { autosize: false, paper_bgcolor: '#ffffff' });
    return { data: structuredClone(this.plotDiv.data), layout, pins: Array.from(this.pinBoard.pins.values()) };
  }

  /**
   * Draw a figure outside the visible page and export it as an image.
   * @param {{data: Object[], layout: Object, pins: Object[]}} figure - Result of copyFigure.
   * @returns {Promise<string>} Data URL: SVG in 2D, a high-resolution PNG for the WebGL scene in 3D.
   * @throws {Error} If Plotly cannot draw or export the figure.
   */
  async drawFigure({ data, layout, pins }) {
    const size = { width: layout.width, height: layout.height };
    const stage = document.createElement('div');
    stage.className = 'report-stage';
    stage.translate = false;
    document.body.append(stage);
    try {
      await Plotly.newPlot(stage, data, layout, { staticPlot: true });
      await this.pinBoard.drawOn(stage, pins);
      return await Plotly.toImage(stage, layout.scene
        ? { ...size, format: 'png', scale: 3 }
        : { ...size, format: 'svg' });
    } finally {
      Plotly.purge(stage);
      stage.remove();
    }
  }

  /**
   * Fill in everything except the figure. The summary, the table, the notes and the credits are
   * copies of what the page shows, so the report cannot disagree with it.
   * @param {string[]} formulas - Terminal formulas.
   * @param {Object} metadata - Metadata of the result.
   */
  fillText(formulas, metadata) {
    const heading = formulas.flatMap((formula, index) => [
      ...(index > 0 ? [' – '] : []),
      ...formulaNodes(formula)
    ]);
    this.slot('system').replaceChildren(...heading);
    this.slot('date').textContent = new Date().toLocaleString('sv-SE').slice(0, 16);

    const copy = (selector) => {
      const node = document.querySelector(selector).cloneNode(true);
      node.removeAttribute('id');
      node.querySelectorAll('[id]').forEach((child) => child.removeAttribute('id'));
      node.querySelectorAll('.info-icon').forEach((icon) => icon.remove());
      node.hidden = false;
      return node;
    };
    this.slot('summary').replaceChildren(copy('#phase-summary'));
    this.slot('table').replaceChildren(copy('#phase-table'));
    this.slot('credits').replaceChildren(...copy('.site-footer').children);

    const notes = ['#model-limits'];
    if (metadata.temperature > 0) notes.push('#temp-hint');
    if (metadata.functional === 'R2SCAN') notes.push('#r2scan-note');
    this.slot('notes').replaceChildren(...notes.map((selector) => {
      const item = document.createElement('li');
      item.append(...copy(selector).childNodes);
      return item;
    }));
  }
}
