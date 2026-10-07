import assert from 'node:assert/strict';
import test from 'node:test';
import { cohortName, INTERN_NAMES } from '../shared/intern-cohort.js';

test('the cohort contains exactly the provided names without duplicates', () => {
  assert.equal(INTERN_NAMES.length, 60);
  assert.equal(new Set(INTERN_NAMES).size, 60);
  for (const name of INTERN_NAMES) assert.equal(cohortName(name), name);
});

test('selected names ignore capitalization and extra spaces', () => {
  assert.equal(cohortName(' aditya   ch '), 'Aditya CH');
  assert.equal(cohortName('VAISHNAVI K'), 'Vaishnavi K');
});

test('partial searches and unknown names cannot be submitted as a selection', () => {
  for (const name of ['', 'Aditya', 'Jyo', 'Jyoshna Smith']) {
    assert.equal(cohortName(name), null);
  }
});
