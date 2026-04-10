# PLC Simulator / Emulator

A web-based Programmable Logic Controller (PLC) simulator built with vanilla HTML, CSS, and JavaScript. No build tools or dependencies required.

## Features

- **Ladder Logic Editor**: Visual drag-and-drop ladder logic programming
- **I/O Simulation Panel**: Toggle digital inputs and observe output states
- **Basic PLC Instructions**:
  - Normally Open (NO) and Normally Closed (NC) contacts
  - Output coils
  - Timers (TON — Timer On Delay)
  - Counters (CTU — Count Up)
- **Real-Time Scan Cycle**: Configurable scan rate with live execution
- **Program Monitor**: Watch variable states in real time

## Getting Started

Simply open `index.html` in a web browser:

```bash
# Option 1: Open directly
open index.html

# Option 2: Serve locally
python3 -m http.server 8000
# Then visit http://localhost:8000
```

## How to Use

1. **Add rungs** using the "Add Rung" button
2. **Drag elements** (contacts, coils, timers, counters) onto rungs
3. **Toggle inputs** in the I/O panel on the right
4. **Start the scan cycle** with the Run/Stop button
5. **Monitor** variable states in the Monitor panel

## License

MIT
