import test from 'node:test'
import assert from 'node:assert/strict'
import { CheckpointGate } from '../sources/Game/Racing/CheckpointGate.js'

const gate = (overrides = {}) => new CheckpointGate({
    id: 'gate-a',
    center: { x: 10, y: 2, z: 0 },
    normal: { x: 1, z: 0 },
    halfWidth: 3,
    minY: 2,
    maxY: 2,
    ...overrides,
})

test('detects a forward crossing and interpolates its exact position', () =>
{
    const checkpoint = gate()
    const hit = checkpoint.intersectSegment(
        { x: 8, y: 2, z: -1 },
        { x: 12, y: 2, z: 1 },
    )

    assert.ok(hit)
    assert.equal(hit.id, 'gate-a')
    assert.equal(hit.t, 0.5)
    assert.deepEqual(hit.point, { x: 10, y: 2, z: 0 })
})

test('ignores reverse crossings and a segment that starts on the plane', () =>
{
    const checkpoint = gate()

    assert.equal(checkpoint.intersectSegment(
        { x: 12, y: 2, z: 0 },
        { x: 8, y: 2, z: 0 },
    ), null)

    assert.equal(checkpoint.intersectSegment(
        { x: 10, y: 2, z: 0 },
        { x: 12, y: 2, z: 0 },
    ), null)
})

test('ignores a crossing outside the gate width', () =>
{
    const hit = gate().intersectSegment(
        { x: 8, y: 2, z: 3.2 },
        { x: 12, y: 2, z: 3.2 },
    )

    assert.equal(hit, null)
})

test('ignores a crossing below or above the gate opening', () =>
{
    const checkpoint = gate()

    assert.equal(checkpoint.intersectSegment(
        { x: 8, y: -0.1, z: 0 },
        { x: 12, y: -0.1, z: 0 },
    ), null)

    assert.equal(checkpoint.intersectSegment(
        { x: 8, y: 4.1, z: 0 },
        { x: 12, y: 4.1, z: 0 },
    ), null)
})

test('normalizes checkpoint direction and rejects invalid geometry', () =>
{
    const checkpoint = gate({ normal: { x: 5, z: 0 } })
    assert.deepEqual(checkpoint.normal, { x: 1, z: 0 })

    assert.throws(() => gate({ normal: { x: 0, z: 0 } }), RangeError)
    assert.throws(() => gate({ halfWidth: 0 }), RangeError)
})
