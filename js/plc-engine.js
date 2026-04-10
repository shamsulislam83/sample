/**
 * PLC Engine — Core simulation logic
 * Handles scan cycle, variable management, and instruction execution.
 */

class PLCEngine {
  constructor() {
    this.variables = {};
    this.rungs = [];
    this.running = false;
    this.scanCount = 0;
    this.scanRate = 100;
    this.scanTimer = null;
    this.listeners = [];

    this._initDefaultIO();
  }

  /** Create default digital I/O variables */
  _initDefaultIO() {
    for (let i = 0; i < 8; i++) {
      this.setVariable(`I0.${i}`, { type: 'BOOL', value: false, category: 'input' });
    }
    for (let i = 0; i < 8; i++) {
      this.setVariable(`Q0.${i}`, { type: 'BOOL', value: false, category: 'output' });
    }
  }

  /** Register a variable */
  setVariable(name, data) {
    this.variables[name] = {
      type: data.type || 'BOOL',
      value: data.value !== undefined ? data.value : false,
      category: data.category || 'internal',
      ...data
    };
  }

  /** Get variable value */
  getVariable(name) {
    if (!this.variables[name]) {
      this.setVariable(name, { type: 'BOOL', value: false, category: 'internal' });
    }
    return this.variables[name].value;
  }

  /** Set variable value */
  setVariableValue(name, value) {
    if (!this.variables[name]) {
      this.setVariable(name, { type: 'BOOL', value: value, category: 'internal' });
    } else {
      this.variables[name].value = value;
    }
    this._notify();
  }

  /** Add a change listener */
  onChange(callback) {
    this.listeners.push(callback);
  }

  /** Notify all listeners */
  _notify() {
    for (const cb of this.listeners) {
      cb();
    }
  }

  /** Set rung program */
  setRungs(rungs) {
    this.rungs = rungs;
  }

  /** Start the PLC scan cycle */
  start() {
    if (this.running) return;
    this.running = true;
    this.scanTimer = setInterval(() => this._scan(), this.scanRate);
    this._notify();
  }

  /** Stop the PLC scan cycle */
  stop() {
    this.running = false;
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    this._notify();
  }

  /** Update scan rate */
  setScanRate(ms) {
    this.scanRate = Math.max(10, Math.min(5000, ms));
    if (this.running) {
      clearInterval(this.scanTimer);
      this.scanTimer = setInterval(() => this._scan(), this.scanRate);
    }
  }

  /** Execute one scan cycle */
  _scan() {
    this.scanCount++;

    for (const rung of this.rungs) {
      this._executeRung(rung);
    }

    this._notify();
  }

  /** Execute a single rung */
  _executeRung(rung) {
    if (!rung.elements || rung.elements.length === 0) {
      rung.energized = false;
      return;
    }

    let powerFlow = true;

    for (const element of rung.elements) {
      switch (element.type) {
        case 'no-contact':
          powerFlow = powerFlow && this._evalNOContact(element);
          break;
        case 'nc-contact':
          powerFlow = powerFlow && this._evalNCContact(element);
          break;
        case 'coil':
          this._evalCoil(element, powerFlow);
          break;
        case 'timer':
          powerFlow = this._evalTimer(element, powerFlow);
          break;
        case 'counter':
          powerFlow = this._evalCounter(element, powerFlow);
          break;
      }
      element.energized = powerFlow;
    }

    rung.energized = powerFlow;
  }

  /** Normally Open Contact: passes power if variable is TRUE */
  _evalNOContact(element) {
    return !!this.getVariable(element.address);
  }

  /** Normally Closed Contact: passes power if variable is FALSE */
  _evalNCContact(element) {
    return !this.getVariable(element.address);
  }

  /** Output Coil: sets variable to power flow state */
  _evalCoil(element, powerFlow) {
    this.setVariableValue(element.address, powerFlow);
  }

  /** Timer On Delay (TON) */
  _evalTimer(element, powerFlow) {
    if (!element._timerState) {
      element._timerState = { elapsed: 0, done: false, running: false };
    }

    const state = element._timerState;
    const preset = (element.preset || 1000);

    if (powerFlow) {
      if (!state.done) {
        state.running = true;
        state.elapsed += this.scanRate;
        if (state.elapsed >= preset) {
          state.elapsed = preset;
          state.done = true;
        }
      }
    } else {
      state.elapsed = 0;
      state.done = false;
      state.running = false;
    }

    // Register timer variables
    const baseName = element.address || 'T0';
    this.variables[baseName + '.DN'] = { type: 'BOOL', value: state.done, category: 'timer' };
    this.variables[baseName + '.TT'] = { type: 'BOOL', value: state.running && !state.done, category: 'timer' };
    this.variables[baseName + '.ET'] = { type: 'INT', value: state.elapsed, category: 'timer' };
    this.variables[baseName + '.PRE'] = { type: 'INT', value: preset, category: 'timer' };

    return state.done;
  }

  /** Count Up Counter (CTU) */
  _evalCounter(element, powerFlow) {
    if (!element._counterState) {
      element._counterState = { count: 0, done: false, prevInput: false };
    }

    const state = element._counterState;
    const preset = (element.preset || 5);

    // Rising edge detection
    if (powerFlow && !state.prevInput) {
      state.count++;
      if (state.count >= preset) {
        state.done = true;
      }
    }
    state.prevInput = powerFlow;

    // Register counter variables
    const baseName = element.address || 'C0';
    this.variables[baseName + '.DN'] = { type: 'BOOL', value: state.done, category: 'counter' };
    this.variables[baseName + '.ACC'] = { type: 'INT', value: state.count, category: 'counter' };
    this.variables[baseName + '.PRE'] = { type: 'INT', value: preset, category: 'counter' };

    return state.done;
  }

  /** Reset a timer or counter */
  resetElement(element) {
    if (element._timerState) {
      element._timerState = { elapsed: 0, done: false, running: false };
    }
    if (element._counterState) {
      element._counterState = { count: 0, done: false, prevInput: false };
    }
  }

  /** Get all variables for monitoring */
  getAllVariables() {
    return Object.entries(this.variables).map(([name, data]) => ({
      name,
      ...data
    }));
  }
}
