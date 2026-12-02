/**
 * Deterministic race-state model.
 *
 * This class deliberately has no Three.js, DOM, or wall-clock dependencies.
 * Pass timestamps in milliseconds so race behaviour can be tested and replayed.
 *
 * checkpointOrder describes the checkpoints for one lap, in the exact order
 * they must be crossed. The final item is the lap/finish-line checkpoint.
 */
export class RaceProgress
{
    constructor({ checkpointOrder, totalLaps = 1 })
    {
        if(!Array.isArray(checkpointOrder) || checkpointOrder.length < 2)
            throw new TypeError('checkpointOrder must contain at least two checkpoint IDs')

        const invalidId = checkpointOrder.some((id) =>
            !(
                (typeof id === 'string' && id.trim().length > 0) ||
                (typeof id === 'number' && Number.isFinite(id))
            )
        )

        if(invalidId)
            throw new TypeError('Checkpoint IDs must be non-empty strings or finite numbers')

        if(new Set(checkpointOrder).size !== checkpointOrder.length)
            throw new TypeError('checkpointOrder cannot contain duplicate IDs')

        if(!Number.isInteger(totalLaps) || totalLaps < 1)
            throw new RangeError('totalLaps must be a positive integer')

        this.checkpointOrder = [...checkpointOrder]
        this.totalLaps = totalLaps
        this.reset()
    }

    reset()
    {
        this.state = 'ready'
        this.startedAtMs = null
        this.lastEventAtMs = null
        this.lapStartedAtMs = null
        this.expectedCheckpointIndex = 0
        this.completedLaps = 0
        this.lapTimesMs = []
        this.finishedAtMs = null
    }

    start(nowMs)
    {
        this.assertTimestamp(nowMs)

        if(this.state !== 'ready')
            return { accepted: false, reason: 'race-already-started' }

        this.state = 'running'
        this.startedAtMs = nowMs
        this.lastEventAtMs = nowMs
        this.lapStartedAtMs = nowMs
        this.expectedCheckpointIndex = 0

        return {
            accepted: true,
            event: 'race-started',
            lap: 1,
            expectedCheckpoint: this.checkpointOrder[0],
        }
    }

    passCheckpoint(checkpointId, nowMs)
    {
        this.assertTimestamp(nowMs)

        if(this.state !== 'running')
            return { accepted: false, reason: 'race-not-running' }

        if(nowMs < this.lastEventAtMs)
            throw new RangeError('Checkpoint timestamps cannot move backwards')

        const expectedCheckpoint = this.checkpointOrder[this.expectedCheckpointIndex]

        if(checkpointId !== expectedCheckpoint)
        {
            return {
                accepted: false,
                reason: 'out-of-order-checkpoint',
                expectedCheckpoint,
            }
        }

        this.lastEventAtMs = nowMs
        const isLapCheckpoint = this.expectedCheckpointIndex === this.checkpointOrder.length - 1

        if(!isLapCheckpoint)
        {
            this.expectedCheckpointIndex++

            return {
                accepted: true,
                event: 'checkpoint',
                checkpoint: checkpointId,
                nextCheckpoint: this.checkpointOrder[this.expectedCheckpointIndex],
                lap: this.completedLaps + 1,
            }
        }

        const lapTimeMs = nowMs - this.lapStartedAtMs
        this.lapTimesMs.push(lapTimeMs)
        this.completedLaps++

        const bestLapMs = Math.min(...this.lapTimesMs)

        if(this.completedLaps === this.totalLaps)
        {
            this.state = 'finished'
            this.finishedAtMs = nowMs

            return {
                accepted: true,
                event: 'race-finished',
                completedLaps: this.completedLaps,
                lapTimeMs,
                bestLapMs,
                totalTimeMs: nowMs - this.startedAtMs,
            }
        }

        this.lapStartedAtMs = nowMs
        this.expectedCheckpointIndex = 0

        return {
            accepted: true,
            event: 'lap-completed',
            completedLaps: this.completedLaps,
            nextLap: this.completedLaps + 1,
            lapTimeMs,
            bestLapMs,
            nextCheckpoint: this.checkpointOrder[0],
        }
    }

    getSnapshot(nowMs = this.lastEventAtMs ?? 0)
    {
        this.assertTimestamp(nowMs)

        if(this.state === 'running' && nowMs < this.lastEventAtMs)
            throw new RangeError('Snapshot time cannot be earlier than the last race event')

        const elapsedMs = this.state === 'ready'
            ? 0
            : (this.finishedAtMs ?? nowMs) - this.startedAtMs

        const currentLapElapsedMs = this.state === 'running'
            ? nowMs - this.lapStartedAtMs
            : null

        return {
            state: this.state,
            totalLaps: this.totalLaps,
            completedLaps: this.completedLaps,
            currentLap: this.state === 'finished' ? this.totalLaps : this.completedLaps + 1,
            expectedCheckpoint: this.state === 'running'
                ? this.checkpointOrder[this.expectedCheckpointIndex]
                : null,
            elapsedMs,
            currentLapElapsedMs,
            lapTimesMs: [...this.lapTimesMs],
            bestLapMs: this.lapTimesMs.length ? Math.min(...this.lapTimesMs) : null,
            finishedAtMs: this.finishedAtMs,
        }
    }

    assertTimestamp(nowMs)
    {
        if(typeof nowMs !== 'number' || !Number.isFinite(nowMs) || nowMs < 0)
            throw new RangeError('Timestamp must be a finite, non-negative number of milliseconds')
    }
}
