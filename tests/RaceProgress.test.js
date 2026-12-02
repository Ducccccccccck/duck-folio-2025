import test from 'node:test'
import assert from 'node:assert/strict'
import { RaceProgress } from '../sources/Game/Racing/RaceProgress.js'

const createRace = (totalLaps = 2) => new RaceProgress({
    checkpointOrder: ['north', 'east', 'finish'],
    totalLaps,
})

test('requires a valid ordered checkpoint list and lap count', () =>
{
    assert.throws(() => new RaceProgress({ checkpointOrder: [] }), TypeError)
    assert.throws(() => new RaceProgress({ checkpointOrder: ['same', 'same'] }), TypeError)
    assert.throws(() => new RaceProgress({ checkpointOrder: ['a', 'b'], totalLaps: 0 }), RangeError)
})

test('starts once and exposes the first expected checkpoint', () =>
{
    const race = createRace()
    assert.deepEqual(race.start(1000), {
        accepted: true,
        event: 'race-started',
        lap: 1,
        expectedCheckpoint: 'north',
    })
    assert.deepEqual(race.start(1100), {
        accepted: false,
        reason: 'race-already-started',
    })
    assert.equal(race.getSnapshot(1500).currentLapElapsedMs, 500)
})

test('rejects checkpoints crossed out of order without advancing progress', () =>
{
    const race = createRace()
    race.start(0)

    assert.deepEqual(race.passCheckpoint('east', 100), {
        accepted: false,
        reason: 'out-of-order-checkpoint',
        expectedCheckpoint: 'north',
    })
    assert.equal(race.getSnapshot(100).expectedCheckpoint, 'north')
})

test('advances through checkpoints in the configured order', () =>
{
    const race = createRace()
    race.start(0)

    assert.equal(race.passCheckpoint('north', 100).nextCheckpoint, 'east')
    assert.equal(race.passCheckpoint('east', 200).nextCheckpoint, 'finish')
    assert.equal(race.getSnapshot(250).expectedCheckpoint, 'finish')
})

test('records lap times and starts the next lap', () =>
{
    const race = createRace(2)
    race.start(1000)
    race.passCheckpoint('north', 1200)
    race.passCheckpoint('east', 1500)

    const result = race.passCheckpoint('finish', 2000)

    assert.equal(result.event, 'lap-completed')
    assert.equal(result.lapTimeMs, 1000)
    assert.equal(result.completedLaps, 1)
    assert.equal(result.nextLap, 2)
    assert.equal(race.getSnapshot(2200).expectedCheckpoint, 'north')
})

test('finishes after the configured number of laps and reports the best lap', () =>
{
    const race = createRace(2)
    race.start(0)

    race.passCheckpoint('north', 100)
    race.passCheckpoint('east', 200)
    race.passCheckpoint('finish', 1000)

    race.passCheckpoint('north', 1200)
    race.passCheckpoint('east', 1400)
    const result = race.passCheckpoint('finish', 2300)

    assert.deepEqual(result, {
        accepted: true,
        event: 'race-finished',
        completedLaps: 2,
        lapTimeMs: 1300,
        bestLapMs: 1000,
        totalTimeMs: 2300,
    })

    const snapshot = race.getSnapshot(5000)
    assert.equal(snapshot.state, 'finished')
    assert.equal(snapshot.elapsedMs, 2300)
    assert.equal(snapshot.currentLapElapsedMs, null)
    assert.deepEqual(snapshot.lapTimesMs, [1000, 1300])
})

test('rejects decreasing timestamps', () =>
{
    const race = createRace()
    race.start(500)
    assert.throws(() => race.passCheckpoint('north', 499), RangeError)
    assert.throws(() => race.getSnapshot(400), RangeError)
})

test('does not accept checkpoint events outside a running race and can reset', () =>
{
    const race = createRace()
    assert.deepEqual(race.passCheckpoint('north', 100), {
        accepted: false,
        reason: 'race-not-running',
    })

    race.start(200)
    race.reset()

    assert.equal(race.getSnapshot().state, 'ready')
    assert.equal(race.getSnapshot().completedLaps, 0)
})
