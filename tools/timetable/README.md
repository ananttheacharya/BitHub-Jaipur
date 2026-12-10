# Timetable tools

Raw cohort timetable CSVs -> one master CSV, ready for the admin import
(`POST /v2/admin/import/timetable`, see docs/prospero/MODULES.md, M3).

- `data/raw/` : 36 cohort timetable CSVs (current odd semester)
- `scripts/merge_timetables.py` : raw -> `data/processed/master_timetable.csv` (711 rows)
- `scripts/import_to_sqlite.py` : the original SQLite prototype import. Kept as a reference
  for porting the import logic to MySQL/Drizzle. It is not used in production.
- `data/processed/` : merge output, `merge_report.txt` and `validation_warnings.csv`

Run: `python3 scripts/merge_timetables.py` from this folder.
Schema and open-world rules: docs/prospero/rooms-schema.md
