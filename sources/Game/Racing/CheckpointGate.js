/**
 * A vertical checkpoint plane tested against a swept vehicle position segment.
 * The calculation is independent from Three.js and the physics engine.
 */
export class CheckpointGate
{
    constructor({ id, center, normal, halfWidth = 5, minY = 0.2, maxY = 4.2 })
    {
        if(id === undefined || id === null || id === '')
            throw new TypeError('Checkpoint gate requires an ID')

        const values = [center?.x, center?.y, center?.z, normal?.x, normal?.z, halfWidth, minY, maxY]
        if(values.some(value => typeof value !== 'number' || !Number.isFinite(value)))
            throw new TypeError('Checkpoint gate values must be finite numbers')

        const normalLength = Math.hypot(normal.x, normal.z)
        if(normalLength < 1e-8)
            throw new RangeError('Checkpoint gate normal cannot be zero')

        if(halfWidth <= 0 || minY >= maxY)
            throw new RangeError('Checkpoint gate dimensions are invalid')

        this.id = id
        this.center = { ...center }
        this.normal = {
            x: normal.x / normalLength,
            z: normal.z / normalLength,
        }
        this.side = {
            x: -this.normal.z,
            z: this.normal.x,
        }
        this.halfWidth = halfWidth
        this.minY = minY
        this.maxY = maxY
    }

    /**
     * Returns the forward crossing point, or null when the segment does not
     * pass through this gate. Reverse crossings are intentionally ignored.
     */
    intersectSegment(previous, current)
    {
        const previousDistance = this.signedDistance(previous)
        const currentDistance = this.signedDistance(current)

        // Require a genuine negative-to-positive crossing. This avoids
        // repeated hits when a vehicle remains on, or starts on, the plane.
        if(previousDistance >= -1e-6 || currentDistance < 0)
            return null

        const denominator = previousDistance - currentDistance
        if(Math.abs(denominator) < 1e-8)
            return null

        const t = previousDistance / denominator
        if(t < 0 || t > 1)
            return null

        const point = {
            x: previous.x + (current.x - previous.x) * t,
            y: previous.y + (current.y - previous.y) * t,
            z: previous.z + (current.z - previous.z) * t,
        }

        if(point.y < this.center.y - this.minY || point.y > this.center.y + this.maxY)
            return null

        const lateral = (
            (point.x - this.center.x) * this.side.x +
            (point.z - this.center.z) * this.side.z
        )

        if(Math.abs(lateral) > this.halfWidth)
            return null

        return {
            id: this.id,
            t,
            point,
        }
    }

    signedDistance(point)
    {
        return (
            (point.x - this.center.x) * this.normal.x +
            (point.z - this.center.z) * this.normal.z
        )
    }
}
