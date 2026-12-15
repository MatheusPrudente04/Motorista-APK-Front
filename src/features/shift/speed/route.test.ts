import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bend, DURATION_MS, heading, samples, STEPS, timeAt, TRAVEL } from './route.ts'

test('a rota começa e termina reta, no centro', () => {
  for (const s of [0, TRAVEL]) {
    assert.equal(Math.abs(bend(s)), 0)
    assert.equal(Math.abs(heading(s)), 0)
  }
  assert.ok(heading(160) < 0 && heading(450) > 0)
})

test('amostras crescentes, como o interpolate exige, e passos dentro dos 7 s', () => {
  const { progress, x, angle } = samples(10)
  assert.equal(progress.length, 11)
  assert.equal(x.length, angle.length)
  assert.ok(progress.every((p, i) => i === 0 || p > progress[i - 1]))
  assert.ok(STEPS.every((step) => timeAt(step.at) < DURATION_MS))
})
