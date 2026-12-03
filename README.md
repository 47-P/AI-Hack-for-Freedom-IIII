# AI Hack for Freedom IIII

A news comparison app for the Middle East. It groups coverage of the same story and shows how
differently backed media reported it, so readers can see past their own echo chamber.

## Outlet data

| File | What it is |
|---|---|
| `data/outlets_master.xlsx` | The master list of 106 outlets. **Edit this one.** |
| `data/outlets.json` | The same list in the format the app reads. Generated, do not edit. |
| `media outlets and their affiliations.xlsx` | Original Iraq research sheet (50 outlets). |
| `Arab world media outlets and their affiliations.xlsx` | Original Arab world research sheet (69 outlets). |

Each outlet carries two labels:

- **Camp**: whose line it follows (Qatar, Saudi Arabia, UAE, Egypt, Iran & allies, Turkey, Russia,
  China, Western, Israel, Local government, Local party or faction, Local private owner, Independent).
- **Control**: how the backer holds it (State-owned, State-funded, Public broadcaster,
  Party or armed faction, Businessman-owned, Independent, Undisclosed / disputed).

The definitions are on the `Label guide` sheet of the master workbook.

After editing the master workbook, regenerate the JSON:

```
python scripts/export_outlets.py
```

`scripts/merge_outlets.py` built the master workbook from the two original sheets. Running it
again overwrites hand edits to the master workbook.

Requires Python 3.10+ and `openpyxl` (`pip install openpyxl`).
