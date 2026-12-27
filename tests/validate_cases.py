#!/usr/bin/env python3
"""Verify every fictional case and canonical SQL answer against real SQLite."""
import json
import sqlite3
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
js = "import { cases } from './src/cases.js'; console.log(JSON.stringify(cases));"
data = subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=root, text=True)
cases = json.loads(data)
count = 0
for case in cases:
    con = sqlite3.connect(':memory:')
    con.executescript(case['database'])
    assert len(case['objectives']) >= 3
    for obj in case['objectives']:
        result = con.execute(obj['solution'])
        cols = [item[0] for item in result.description]
        assert set(obj['expected']['columns']).issubset(cols), (case['id'], obj['id'], 'columns')
        positions = [cols.index(name) for name in obj['expected']['columns']]
        actual = sorted(tuple(row[i] for i in positions) for row in result.fetchall())
        expected = sorted(tuple(row) for row in obj['expected']['rows'])
        assert actual == expected, (case['id'], obj['id'], actual, expected)
        plan = con.execute('EXPLAIN QUERY PLAN '+obj['solution'].rstrip(';')).fetchall()
        assert plan, (case['id'], obj['id'], 'query plan')
        count += 1
    con.close()
print(f'PASS: {count} canonical SQL objectives across {len(cases)} cases, including query plans.')
