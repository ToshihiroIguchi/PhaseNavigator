/**
 * Pinned phase details: clicking a phase keeps its hover text on the diagram.
 */

/**
 * Convert ternary fractions to the paper coordinates used by layout annotations.
 * Plotly has no annotations in ternary coordinates, so the position is derived from
 * the largest upward triangle that fits, centred, into the plot area.
 * @param {number[]} fractions - The a (top), b (bottom left) and c (bottom right) fractions.
 * @param {number[]} minimums - Current lower limits of the a, b and c axes (above 0 when zoomed in).
 * @param {number} width - Width of the plot area in pixels.
 * @param {number} height - Height of the plot area in pixels.
 * @returns {{x: number, y: number}|null} Paper coordinates, or null outside the visible triangle.
 */
function ternaryToPaper(fractions, minimums, width, height) {
  const span = 1 - minimums.reduce((sum, value) => sum + value, 0);
  const [a, b, c] = fractions.map((value, i) => (value - minimums[i]) / span);
  if (!(Math.min(a, b, c) >= -1e-6)) return null;
  const side = Math.min(width, (height * 2) / Math.sqrt(3));
  const triangleHeight = (side * Math.sqrt(3)) / 2;
  return {
    x: 0.5 + ((c + a / 2 - 0.5) * side) / width,
    y: 0.5 + ((a - 0.5) * triangleHeight) / height
  };
}

/**
 * Turn the entry ID inside a hover text into a Materials Project link.
 * @param {string} hoverText - Hover text whose second line is the entry ID.
 * @param {string} entryId - Entry ID such as "mp-1234-GGA+U".
 * @returns {string} Annotation text; unchanged when the ID has no material page.
 */
function linkEntryId(hoverText, entryId) {
  const url = materialUrl(entryId);
  if (!url) return hoverText;
  return hoverText.replace(
    `<br>${entryId}<br>`,
    () => `<br><a href="${url}" target="_blank">${entryId}</a><br>`
  );
}

/**
 * Project a point of a 3D scene onto the screen.
 * @param {{model: number[], view: number[], projection: number[]}} camera - Column-major 4x4 matrices.
 * @param {number[]} position - The x, y and z coordinates in scene units.
 * @param {number} width - Width of the scene in pixels.
 * @param {number} height - Height of the scene in pixels.
 * @returns {{x: number, y: number, depth: number}} Pixels from the top left corner; a smaller depth is nearer.
 */
function projectToScreen(camera, position, width, height) {
  const [x, y, z, w] = [camera.model, camera.view, camera.projection].reduce(
    (vector, matrix) => [0, 1, 2, 3].map(
      (row) => vector.reduce((sum, value, column) => sum + matrix[4 * column + row] * value, 0)
    ),
    [...position, 1]
  );
  return { x: (0.5 + (0.5 * x) / w) * width, y: (0.5 - (0.5 * y) / w) * height, depth: z / w };
}

/**
 * Find the marker under the pointer: the front one of those that cover it, otherwise the closest
 * one within the tolerance.
 * @param {Array<{x: number, y: number, depth: number, radius: number}>} markers - Projected markers.
 * @param {number} x - Pointer position in pixels.
 * @param {number} y - Pointer position in pixels.
 * @param {number} tolerance - Largest accepted distance from the edge of a marker in pixels.
 * @returns {Object|null} The chosen marker, or null when there is none.
 */
function pickMarker(markers, x, y, tolerance) {
  const near = markers
    .map((marker) => ({ marker, gap: Math.max(0, Math.hypot(marker.x - x, marker.y - y) - marker.radius) }))
    .filter(({ gap }) => gap <= tolerance)
    .sort((first, second) => first.gap - second.gap || first.marker.depth - second.marker.depth);
  return near.length > 0 ? near[0].marker : null;
}

/** Keeps the pinned phases of one diagram and draws them as Plotly annotations. */
class PinBoard {
  /**
   * @param {HTMLElement} plotDiv - The Plotly container.
   * @param {HTMLElement} toolbar - Row with the hint; shown together with a diagram.
   * @param {HTMLButtonElement} clearButton - Button that removes every pin.
   */
  constructor(plotDiv, toolbar, clearButton) {
    this.plotDiv = plotDiv;
    this.toolbar = toolbar;
    this.clearButton = clearButton;
    this.pins = new Map();
    this.drawn = '[]';
    this.press = null;

    clearButton.addEventListener('click', () => this.clear());
    document.addEventListener('keydown', (event) => {
      // Esc also cancels an IME conversion and closes a dropdown; that must not remove the pins.
      const editing = event.isComposing
        || event.target.closest?.('select, textarea, input:not([type="checkbox"]):not([type="range"])');
      if (event.key === 'Escape' && !editing) this.clear();
    });
    // Capture phase: the 3D canvas handles the pointer events itself.
    plotDiv.addEventListener('pointerdown', (event) => this.startPress(event), true);
    window.addEventListener('pointerup', (event) => this.endPress(event), true);
    window.addEventListener('pointercancel', () => { this.press = null; }, true);
  }

  /** Start without pins on a diagram that was just drawn with Plotly.newPlot. */
  attach() {
    this.pins.clear();
    this.drawn = '[]';
    this.press = null;
    this.toolbar.hidden = false;
    this.clearButton.hidden = true;

    // In 3D, Plotly finds the point under the pointer with a delay and repeats the event on every
    // frame, so startPress and endPress handle the clicks there.
    if (!this.is3d()) {
      this.plotDiv.on('plotly_click', (event) => {
        const point = event.points && event.points[0];
        // Redraw only after Plotly has finished handling the click.
        if (point) setTimeout(() => this.toggle(point), 0);
      });
    }
    // Zooming, resizing and hiding a legend group move or hide the pins.
    this.plotDiv.on('plotly_afterplot', () => this.draw());
  }

  /**
   * Tell whether the current diagram is a 3D scene.
   * @returns {boolean} True for four components.
   */
  is3d() {
    return Boolean(this.plotDiv.layout && this.plotDiv.layout.scene);
  }

  /**
   * Remember where the pointer went down on a 3D diagram.
   * @param {PointerEvent} event - The pointerdown event.
   */
  startPress(event) {
    const onCanvas = event.target.closest('.gl-container') && !event.target.closest('a');
    this.press = event.isPrimary && event.button === 0 && this.is3d() && onCanvas
      ? { x: event.clientX, y: event.clientY }
      : null;
  }

  /**
   * Toggle the phase under a 3D click; a press that moved is a rotation.
   * @param {PointerEvent} event - The pointerup event.
   */
  endPress(event) {
    const press = this.press;
    this.press = null;
    if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
    // Fingers are less precise than a mouse pointer.
    const marker = this.sceneMarkerAt(press.x, press.y, event.pointerType === 'touch' ? 16 : 8);
    // Redraw only after Plotly has finished handling the click.
    if (marker) setTimeout(() => this.toggle(marker), 0);
  }

  /**
   * Find the phase drawn at a position of the 3D scene.
   * @param {number} clientX - Horizontal position in the browser window.
   * @param {number} clientY - Vertical position in the browser window.
   * @param {number} tolerance - Accepted distance from the edge of a marker in pixels.
   * @returns {{curveNumber: number, pointNumber: number}|null} The phase, or null when there is none.
   */
  sceneMarkerAt(clientX, clientY, tolerance) {
    const scene = this.plotDiv._fullLayout.scene._scene;
    if (!scene || !scene.glplot) return null;
    const box = scene.container.getBoundingClientRect();
    const markers = this.plotDiv.data.flatMap((trace, curveNumber) => {
      if (!trace.customdata || trace.visible === 'legendonly') return [];
      // Plotly draws a 3D marker with a radius of about 1.8 px per unit of size.
      const radius = trace.marker.size * 1.8;
      return Array.from(trace.x, (x, pointNumber) => {
        const position = [x, trace.y[pointNumber], trace.z[pointNumber]].map((v, i) => v * scene.dataScale[i]);
        const screen = projectToScreen(scene.glplot.cameraParams, position, box.width, box.height);
        return { ...screen, radius, curveNumber, pointNumber };
      });
    });
    return pickMarker(markers, clientX - box.left, clientY - box.top, tolerance);
  }

  /**
   * Pin a phase, or remove its pin.
   * @param {{curveNumber: number, pointNumber: number}} point - Plotly event point.
   */
  toggle({ curveNumber, pointNumber }) {
    const trace = this.plotDiv.data && this.plotDiv.data[curveNumber];
    // Only the phase markers carry entry IDs; lines and labels cannot be pinned.
    if (!trace || !trace.customdata || trace.customdata[pointNumber] === undefined) return;
    const key = `${curveNumber}:${pointNumber}`;
    if (!this.pins.delete(key)) this.pins.set(key, { curveNumber, pointNumber });
    this.draw();
  }

  /** Remove every pin. */
  clear() {
    if (this.pins.size === 0) return;
    this.pins.clear();
    this.draw();
  }

  /**
   * Locate a pinned phase in the coordinates of its annotation.
   * @param {Object} trace - Plotly trace of the phase.
   * @param {number} index - Index of the phase in the trace.
   * @param {HTMLElement} plotDiv - Plotly container the annotation is for.
   * @returns {Object|null} Position keys of the annotation, or null when it is out of view.
   */
  position(trace, index, plotDiv) {
    if (trace.type === 'scatter3d') {
      return { x: trace.x[index], y: trace.y[index], z: trace.z[index], ax: 70, ay: -60 };
    }
    if (trace.type === 'scatterternary') {
      const { _size: size, ternary } = plotDiv._fullLayout;
      const minimums = [ternary.aaxis.min, ternary.baxis.min, ternary.caxis.min];
      const fractions = [trace.a[index], trace.b[index], trace.c[index]];
      const paper = ternaryToPaper(fractions, minimums, size.w, size.h);
      if (!paper) return null;
      const onRight = paper.x > 0.5;
      const room = onRight ? size.r + (1 - paper.x) * size.w : size.l + paper.x * size.w;
      // Outside the triangle when the text (about 235 px wide) fits there, otherwise inwards.
      const offset = room > 275 ? { ax: onRight ? 145 : -145, ay: -30 }
        : { ax: onRight ? -90 : 90, ay: paper.y > 0.7 ? 50 : -50 };
      return { ...paper, xref: 'paper', yref: 'paper', ...offset };
    }
    const { xaxis, yaxis } = plotDiv._fullLayout;
    const [x, y] = [trace.x[index], trace.y[index]];
    const across = (x - xaxis.range[0]) / (xaxis.range[1] - xaxis.range[0]);
    const up = (y - yaxis.range[0]) / (yaxis.range[1] - yaxis.range[0]);
    return { x, y, xref: 'x', yref: 'y', ax: across > 0.5 ? -90 : 90, ay: up > 0.7 ? 50 : -50 };
  }

  /**
   * Build the annotation of one pin.
   * @param {{curveNumber: number, pointNumber: number}} pin - The pinned phase.
   * @param {HTMLElement} plotDiv - Plotly container the annotation is for.
   * @returns {Object|null} A Plotly annotation, or null when the phase is not visible.
   */
  annotation({ curveNumber, pointNumber }, plotDiv) {
    const trace = plotDiv.data[curveNumber];
    if (trace.visible === 'legendonly') return null;
    const position = this.position(trace, pointNumber, plotDiv);
    return position && {
      ...position,
      text: linkEntryId(trace.hovertext[pointNumber], trace.customdata[pointNumber]),
      align: 'left',
      showarrow: true,
      arrowhead: 0,
      arrowwidth: 1.5,
      arrowcolor: '#1d4ed8',
      bgcolor: 'rgba(255,255,255,0.95)',
      bordercolor: '#1d4ed8',
      borderwidth: 1.5,
      borderpad: 5,
      font: { size: 12, color: '#1e293b' }
    };
  }

  /** Redraw the pins when they, or their positions, have changed. */
  draw() {
    this.clearButton.hidden = this.pins.size === 0;
    const annotations = Array.from(this.pins.values(), (pin) => this.annotation(pin, this.plotDiv)).filter(Boolean);
    const next = JSON.stringify(annotations);
    if (next === this.drawn) return; // also ends the loop relayout -> plotly_afterplot -> draw
    this.drawn = next;
    this.setAnnotations(this.plotDiv, annotations);
  }

  /**
   * Draw pins on another copy of the diagram, placed for the size of that copy.
   * @param {HTMLElement} plotDiv - Plotly container of the copy.
   * @param {Array<{curveNumber: number, pointNumber: number}>} pins - Phases to pin.
   * @returns {Promise<void>} Resolves once the pins are drawn.
   */
  async drawOn(plotDiv, pins) {
    const annotations = pins.map((pin) => this.annotation(pin, plotDiv)).filter(Boolean);
    if (annotations.length > 0) await this.setAnnotations(plotDiv, annotations);
  }

  /**
   * Replace the annotations of a diagram.
   * @param {HTMLElement} plotDiv - Plotly container.
   * @param {Object[]} annotations - Plotly annotations.
   * @returns {Promise<HTMLElement>} Resolves once they are drawn.
   */
  setAnnotations(plotDiv, annotations) {
    return Plotly.relayout(plotDiv, { [plotDiv.layout.scene ? 'scene.annotations' : 'annotations']: annotations });
  }
}
