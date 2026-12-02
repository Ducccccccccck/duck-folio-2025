import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { RaceProgress } from './RaceProgress.js'
import { RaceTrack } from './RaceTrack.js'
import { RaceHUD } from './RaceHUD.js'

const TOTAL_LAPS = 3
const CHECKPOINT_ORDER = ['east', 'south', 'west', 'finish']

export class Racing
{
    constructor()
    {
        this.game = Game.getInstance()
        this.track = null
        this.race = null
        this.previousPosition = new THREE.Vector3()
        this.previousTimeMs = 0

        this.hud = new RaceHUD()

        this.game.inputs.addActions([
            {
                name: 'raceStart',
                categories: ['wandering', 'racing'],
                keys: ['Keyboard.KeyT'],
            },
            {
                name: 'raceReset',
                categories: ['wandering', 'racing'],
                keys: ['Keyboard.KeyY'],
            },
        ])

        this.game.inputs.events.on('raceStart', (action) =>
        {
            if(action.active)
                this.start()
        })

        this.game.inputs.events.on('raceReset', (action) =>
        {
            if(action.active)
                this.reset()
        })

        this.tickCallback = () => this.update()
        this.game.ticker.events.on('tick', this.tickCallback, 7.5)

        this.hud.setMessage('T  START RACE')
    }

    getNowMs()
    {
        return this.game.ticker.elapsed * 1000
    }

    getGroundHeight()
    {
        const wheels = this.game.physicalVehicle.wheels.items
            .filter(wheel => wheel.inContact && wheel.contactPoint)

        if(wheels.length < 2)
            return null

        const total = wheels.reduce((sum, wheel) => sum + wheel.contactPoint.y, 0)
        return total / wheels.length
    }

    createTrack()
    {
        const vehicle = this.game.physicalVehicle
        const groundY = this.getGroundHeight()

        if(groundY === null)
        {
            this.hud.setMessage('WAIT FOR THE CAR TO LAND')
            return false
        }

        this.track = new RaceTrack({
            scene: this.game.scene,
            center: vehicle.position,
            groundY,
            physicsWorld: this.game.physics.world,
            RAPIER: this.game.RAPIER,
            floorCollisionGroup: this.game.physics.categories.floor,
        })

        return true
    }

    start()
    {
        if(this.race?.state === 'running')
            return false

        if(!this.track && !this.createTrack())
            return false

        this.race = new RaceProgress({
            checkpointOrder: CHECKPOINT_ORDER,
            totalLaps: TOTAL_LAPS,
        })

        const startPosition = this.track.getStartPosition()
        this.game.physicalVehicle.moveTo(startPosition, 0)

        this.previousPosition.set(startPosition.x, startPosition.y, startPosition.z)
        this.previousTimeMs = this.getNowMs()

        this.race.start(this.previousTimeMs)
        this.hud.update(this.race.getSnapshot(this.previousTimeMs))
        return true
    }

    reset()
    {
        if(!this.track)
        {
            this.race = null
            this.hud.update(null)
            this.hud.setMessage('T  START RACE')
            return
        }

        this.race?.reset()

        const startPosition = this.track.getStartPosition()
        this.game.physicalVehicle.moveTo(startPosition, 0)

        this.previousPosition.set(startPosition.x, startPosition.y, startPosition.z)
        this.previousTimeMs = this.getNowMs()

        this.hud.update(this.race?.getSnapshot(this.previousTimeMs) ?? null)
        this.hud.setMessage('T  START RACE')
    }

    update()
    {
        if(!this.race || this.race.state !== 'running' || !this.track)
            return

        const vehiclePosition = this.game.physicalVehicle.position
        const currentPosition = {
            x: vehiclePosition.x,
            y: vehiclePosition.y,
            z: vehiclePosition.z,
        }

        const nowMs = this.getNowMs()
        const crossings = []

        for(const gate of this.track.getCheckpointList())
        {
            const crossing = gate.intersectSegment(this.previousPosition, currentPosition)
            if(crossing)
                crossings.push(crossing)
        }

        crossings.sort((a, b) => a.t - b.t)

        for(const crossing of crossings)
        {
            const crossingTimeMs = this.previousTimeMs + (nowMs - this.previousTimeMs) * crossing.t
            const result = this.race.passCheckpoint(crossing.id, crossingTimeMs)

            if(!result.accepted)
                continue

            if(result.event === 'lap-completed')
                this.hud.setMessage(`LAP ${result.completedLaps} COMPLETE`)
            else if(result.event === 'race-finished')
                this.hud.setMessage('FINISHED')
        }

        this.previousPosition.set(currentPosition.x, currentPosition.y, currentPosition.z)
        this.previousTimeMs = nowMs

        this.hud.update(this.race.getSnapshot(nowMs))
    }

    dispose()
    {
        this.game.ticker.events.off('tick', this.tickCallback)
        this.track?.dispose()
        this.hud.dispose()
    }
}
