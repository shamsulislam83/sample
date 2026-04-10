/**
 * Ladder UI — Manages the visual ladder logic editor
 * Handles drag-and-drop, element rendering, and rung management.
 */

class LadderUI {
  constructor(engine) {
    this.engine = engine;
    this.rungs = [];
    this.rungCounter = 0;
    this.dragData = null;

    this.rungsContainer = document.getElementById('rungs-container');
    this.palette = document.getElementById('element-palette');
    this.modal = document.getElementById('element-config-modal');
    this.modalTitle = document.getElementById('modal-title');
    this.modalBody = document.getElementById('modal-body');
    this.modalOk = document.getElementById('modal-ok');
    this.modalCancel = document.getElementById('modal-cancel');

    this._setupPaletteDrag();
    this._setupModal();
  }

  /** Setup drag events on palette items */
  _setupPaletteDrag() {
    const items = this.palette.querySelectorAll('.palette-item');
    items.forEach(item => {
      item.addEventListener('dragstart', (e) => {
        this.dragData = { type: item.dataset.type, source: 'palette' };
        e.dataTransfer.setData('text/plain', item.dataset.type);
        e.dataTransfer.effectAllowed = 'copy';
      });
      item.addEventListener('dragend', () => {
        this.dragData = null;
      });
    });
  }

  /** Setup modal events */
  _setupModal() {
    this.modalCancel.addEventListener('click', () => this._hideModal());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this._hideModal();
    });
  }

  /** Show configuration modal for an element */
  _showModal(title, fields, callback) {
    this.modalTitle.textContent = title;
    this.modalBody.innerHTML = '';

    for (const field of fields) {
      const label = document.createElement('label');
      label.textContent = field.label;
      this.modalBody.appendChild(label);

      const input = document.createElement('input');
      input.type = field.inputType || 'text';
      input.value = field.defaultValue || '';
      input.id = 'modal-field-' + field.name;
      if (field.placeholder) input.placeholder = field.placeholder;
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
      this.modalBody.appendChild(input);
    }

    this.modal.classList.remove('hidden');

    // Focus the first input
    const firstInput = this.modalBody.querySelector('input');
    if (firstInput) firstInput.focus();

    // Handle OK
    const newOk = this.modalOk.cloneNode(true);
    this.modalOk.parentNode.replaceChild(newOk, this.modalOk);
    this.modalOk = newOk;

    this.modalOk.addEventListener('click', () => {
      const values = {};
      for (const field of fields) {
        const input = document.getElementById('modal-field-' + field.name);
        values[field.name] = field.inputType === 'number' ? Number(input.value) : input.value;
      }
      callback(values);
      this._hideModal();
    });

    // Handle Enter key
    this.modalBody.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.modalOk.click();
      }
    });
  }

  /** Hide the modal */
  _hideModal() {
    this.modal.classList.add('hidden');
  }

  /** Add a new rung */
  addRung() {
    this.rungCounter++;
    const rung = {
      id: this.rungCounter,
      elements: [],
      energized: false
    };
    this.rungs.push(rung);
    this._renderRungs();
    this._syncEngine();
  }

  /** Remove a rung */
  removeRung(rungId) {
    this.rungs = this.rungs.filter(r => r.id !== rungId);
    this._renderRungs();
    this._syncEngine();
  }

  /** Clear all rungs */
  clearAll() {
    this.rungs = [];
    this.rungCounter = 0;
    this._renderRungs();
    this._syncEngine();
  }

  /** Sync rungs to the engine */
  _syncEngine() {
    this.engine.setRungs(this.rungs);
  }

  /** Render all rungs */
  _renderRungs() {
    this.rungsContainer.innerHTML = '';

    if (this.rungs.length === 0) {
      this.rungsContainer.innerHTML = '<p class="empty-message">Click "Add Rung" to start programming.</p>';
      return;
    }

    for (const rung of this.rungs) {
      const rungEl = this._createRungElement(rung);
      this.rungsContainer.appendChild(rungEl);
    }
  }

  /** Create a rung DOM element */
  _createRungElement(rung) {
    const rungEl = document.createElement('div');
    rungEl.className = 'rung';
    rungEl.dataset.rungId = rung.id;

    // Header
    const header = document.createElement('div');
    header.className = 'rung-header';
    header.innerHTML = `
      <span>Rung ${rung.id}</span>
      <div class="rung-actions">
        <button class="btn-delete-rung" title="Delete rung">✕</button>
      </div>
    `;
    header.querySelector('.btn-delete-rung').addEventListener('click', () => {
      this.removeRung(rung.id);
    });

    // Body
    const body = document.createElement('div');
    body.className = 'rung-body';

    const elementsContainer = document.createElement('div');
    elementsContainer.className = 'rung-elements';

    if (rung.elements.length === 0) {
      const dropZone = this._createDropZone(rung);
      dropZone.classList.add('empty-zone');
      elementsContainer.appendChild(dropZone);
    } else {
      for (let i = 0; i < rung.elements.length; i++) {
        const elem = rung.elements[i];
        const elemEl = this._createElementNode(elem, rung);
        elementsContainer.appendChild(elemEl);

        if (i < rung.elements.length - 1) {
          const wire = document.createElement('div');
          wire.className = 'wire' + (elem.energized ? ' energized' : '');
          elementsContainer.appendChild(wire);
        }
      }
      // Drop zone at the end
      const dropZone = this._createDropZone(rung);
      elementsContainer.appendChild(dropZone);
    }

    body.appendChild(elementsContainer);
    rungEl.appendChild(header);
    rungEl.appendChild(body);

    return rungEl;
  }

  /** Create a drop zone for a rung */
  _createDropZone(rung) {
    const zone = document.createElement('div');
    zone.className = 'rung-drop-zone';

    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      zone.classList.add('drag-over');
    });

    zone.addEventListener('dragleave', () => {
      zone.classList.remove('drag-over');
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const type = e.dataTransfer.getData('text/plain');
      if (type) {
        this._promptAddElement(type, rung);
      }
    });

    return zone;
  }

  /** Prompt user to configure a new element before adding it */
  _promptAddElement(type, rung) {
    const fields = this._getFieldsForType(type);
    const title = this._getTitleForType(type);

    this._showModal(title, fields, (values) => {
      const element = this._createElementData(type, values);
      rung.elements.push(element);
      this._renderRungs();
      this._syncEngine();
    });
  }

  /** Get config fields for an element type */
  _getFieldsForType(type) {
    switch (type) {
      case 'no-contact':
      case 'nc-contact':
        return [
          { name: 'address', label: 'Address (e.g., I0.0, M0.0)', defaultValue: 'I0.0', placeholder: 'I0.0' }
        ];
      case 'coil':
        return [
          { name: 'address', label: 'Address (e.g., Q0.0, M0.0)', defaultValue: 'Q0.0', placeholder: 'Q0.0' }
        ];
      case 'timer':
        return [
          { name: 'address', label: 'Timer Name (e.g., T0)', defaultValue: 'T0', placeholder: 'T0' },
          { name: 'preset', label: 'Preset Time (ms)', inputType: 'number', defaultValue: 1000, min: 10, max: 60000 }
        ];
      case 'counter':
        return [
          { name: 'address', label: 'Counter Name (e.g., C0)', defaultValue: 'C0', placeholder: 'C0' },
          { name: 'preset', label: 'Preset Count', inputType: 'number', defaultValue: 5, min: 1, max: 9999 }
        ];
      default:
        return [];
    }
  }

  /** Get display title for element type */
  _getTitleForType(type) {
    const titles = {
      'no-contact': 'Add NO Contact',
      'nc-contact': 'Add NC Contact',
      'coil': 'Add Output Coil',
      'timer': 'Add Timer (TON)',
      'counter': 'Add Counter (CTU)'
    };
    return titles[type] || 'Add Element';
  }

  /** Create element data object */
  _createElementData(type, values) {
    const element = {
      type: type,
      address: values.address || '',
      energized: false
    };
    if (type === 'timer' || type === 'counter') {
      element.preset = values.preset || (type === 'timer' ? 1000 : 5);
    }
    return element;
  }

  /** Create a visual element node */
  _createElementNode(element, rung) {
    const el = document.createElement('div');
    el.className = 'ladder-element' + (element.energized ? ' energized' : '');

    const label = document.createElement('span');
    label.className = 'element-label';
    label.textContent = element.address;

    const svg = this._getSVGForType(element.type);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = '✕';
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      rung.elements = rung.elements.filter(e => e !== element);
      this.engine.resetElement(element);
      this._renderRungs();
      this._syncEngine();
    });

    el.appendChild(label);
    el.appendChild(svg);

    // Show value for timers and counters
    if (element.type === 'timer') {
      const val = document.createElement('span');
      val.className = 'element-value';
      const elapsed = element._timerState ? element._timerState.elapsed : 0;
      val.textContent = `${elapsed}/${element.preset}ms`;
      el.appendChild(val);
    } else if (element.type === 'counter') {
      const val = document.createElement('span');
      val.className = 'element-value';
      const count = element._counterState ? element._counterState.count : 0;
      val.textContent = `${count}/${element.preset}`;
      el.appendChild(val);
    }

    el.appendChild(deleteBtn);

    // Click to edit
    el.addEventListener('dblclick', () => {
      const fields = this._getFieldsForType(element.type);
      // Pre-fill current values
      for (const f of fields) {
        f.defaultValue = element[f.name] || f.defaultValue;
      }
      this._showModal('Edit ' + this._getTitleForType(element.type).replace('Add ', ''), fields, (values) => {
        element.address = values.address || element.address;
        if (values.preset !== undefined) {
          element.preset = values.preset;
          this.engine.resetElement(element);
        }
        this._renderRungs();
        this._syncEngine();
      });
    });

    return el;
  }

  /** Get SVG for an element type */
  _getSVGForType(type) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 60 40');
    svg.setAttribute('width', '60');
    svg.setAttribute('height', '40');

    switch (type) {
      case 'no-contact':
        svg.innerHTML = `
          <line x1="0" y1="20" x2="15" y2="20" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="20" y1="5" x2="20" y2="35" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="40" y1="5" x2="40" y2="35" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="45" y1="20" x2="60" y2="20" stroke="#e0e0e0" stroke-width="2"/>
        `;
        break;
      case 'nc-contact':
        svg.innerHTML = `
          <line x1="0" y1="20" x2="15" y2="20" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="20" y1="5" x2="20" y2="35" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="40" y1="5" x2="40" y2="35" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="22" y1="33" x2="38" y2="7" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="45" y1="20" x2="60" y2="20" stroke="#e0e0e0" stroke-width="2"/>
        `;
        break;
      case 'coil':
        svg.innerHTML = `
          <line x1="0" y1="20" x2="15" y2="20" stroke="#e0e0e0" stroke-width="2"/>
          <circle cx="30" cy="20" r="12" fill="none" stroke="#e0e0e0" stroke-width="2"/>
          <line x1="45" y1="20" x2="60" y2="20" stroke="#e0e0e0" stroke-width="2"/>
        `;
        break;
      case 'timer':
        svg.innerHTML = `
          <rect x="5" y="5" width="50" height="30" fill="none" stroke="#e0e0e0" stroke-width="2" rx="3"/>
          <text x="30" y="24" text-anchor="middle" font-size="11" fill="#e0e0e0">TON</text>
        `;
        break;
      case 'counter':
        svg.innerHTML = `
          <rect x="5" y="5" width="50" height="30" fill="none" stroke="#e0e0e0" stroke-width="2" rx="3"/>
          <text x="30" y="24" text-anchor="middle" font-size="11" fill="#e0e0e0">CTU</text>
        `;
        break;
    }

    return svg;
  }

  /** Update visual state (called by engine on each scan) */
  updateVisuals() {
    this._renderRungs();
  }
}
