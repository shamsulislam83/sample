/**
 * App — Main application controller
 * Wires together the PLC engine, ladder UI, I/O panel, and monitor.
 */

(function () {
  'use strict';

  const engine = new PLCEngine();
  const ladderUI = new LadderUI(engine);

  // === DOM References ===
  const btnRun = document.getElementById('btn-run');
  const btnAddRung = document.getElementById('btn-add-rung');
  const btnClear = document.getElementById('btn-clear');
  const scanRateInput = document.getElementById('scan-rate-input');
  const plcStatus = document.getElementById('plc-status');
  const scanCounter = document.getElementById('scan-counter');
  const inputsGrid = document.getElementById('inputs-grid');
  const outputsGrid = document.getElementById('outputs-grid');
  const monitorTbody = document.getElementById('monitor-tbody');

  // === I/O Panel Setup ===
  function buildIOPanel() {
    inputsGrid.innerHTML = '';
    outputsGrid.innerHTML = '';

    for (let i = 0; i < 8; i++) {
      const addr = `I0.${i}`;
      const item = document.createElement('div');
      item.className = 'io-item';

      const toggle = document.createElement('button');
      toggle.className = 'io-toggle';
      toggle.dataset.address = addr;
      toggle.addEventListener('click', () => {
        const current = engine.getVariable(addr);
        engine.setVariableValue(addr, !current);
        updateIOPanel();
      });

      const label = document.createElement('label');
      label.textContent = addr;

      item.appendChild(toggle);
      item.appendChild(label);
      inputsGrid.appendChild(item);
    }

    for (let i = 0; i < 8; i++) {
      const addr = `Q0.${i}`;
      const item = document.createElement('div');
      item.className = 'io-item';

      const indicator = document.createElement('div');
      indicator.className = 'io-indicator';
      indicator.dataset.address = addr;

      const label = document.createElement('label');
      label.textContent = addr;

      item.appendChild(indicator);
      item.appendChild(label);
      outputsGrid.appendChild(item);
    }
  }

  function updateIOPanel() {
    const toggles = inputsGrid.querySelectorAll('.io-toggle');
    toggles.forEach(toggle => {
      const val = engine.getVariable(toggle.dataset.address);
      toggle.classList.toggle('on', !!val);
    });

    const indicators = outputsGrid.querySelectorAll('.io-indicator');
    indicators.forEach(ind => {
      const val = engine.getVariable(ind.dataset.address);
      ind.classList.toggle('on', !!val);
    });
  }

  // === Monitor Panel ===
  function updateMonitor() {
    const vars = engine.getAllVariables();
    monitorTbody.innerHTML = '';

    // Sort: inputs first, then outputs, then timers/counters, then internal
    const order = { input: 0, output: 1, timer: 2, counter: 3, internal: 4 };
    vars.sort((a, b) => {
      const oa = order[a.category] || 5;
      const ob = order[b.category] || 5;
      if (oa !== ob) return oa - ob;
      return a.name.localeCompare(b.name);
    });

    for (const v of vars) {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = v.name;

      const tdType = document.createElement('td');
      tdType.textContent = v.type;

      const tdVal = document.createElement('td');
      if (v.type === 'BOOL') {
        tdVal.textContent = v.value ? 'TRUE' : 'FALSE';
        tdVal.className = v.value ? 'val-true' : 'val-false';
      } else {
        tdVal.textContent = v.value;
        tdVal.className = 'val-number';
      }

      tr.appendChild(tdName);
      tr.appendChild(tdType);
      tr.appendChild(tdVal);
      monitorTbody.appendChild(tr);
    }
  }

  // === Toolbar Events ===
  btnRun.addEventListener('click', () => {
    if (engine.running) {
      engine.stop();
      btnRun.textContent = '▶ Run';
      btnRun.classList.remove('running');
      plcStatus.textContent = 'STOPPED';
      plcStatus.className = 'status-stopped';
    } else {
      engine.start();
      btnRun.textContent = '■ Stop';
      btnRun.classList.add('running');
      plcStatus.textContent = 'RUNNING';
      plcStatus.className = 'status-running';
    }
  });

  btnAddRung.addEventListener('click', () => {
    ladderUI.addRung();
  });

  btnClear.addEventListener('click', () => {
    if (confirm('Clear all rungs?')) {
      engine.stop();
      btnRun.textContent = '▶ Run';
      btnRun.classList.remove('running');
      plcStatus.textContent = 'STOPPED';
      plcStatus.className = 'status-stopped';
      ladderUI.clearAll();
    }
  });

  scanRateInput.addEventListener('change', () => {
    engine.setScanRate(Number(scanRateInput.value));
  });

  // === Engine Change Listener ===
  engine.onChange(() => {
    scanCounter.textContent = `Scan: ${engine.scanCount}`;
    updateIOPanel();
    updateMonitor();
    ladderUI.updateVisuals();
  });

  // === Init ===
  buildIOPanel();
  updateIOPanel();
  updateMonitor();
})();
