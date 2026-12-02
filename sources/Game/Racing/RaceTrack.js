import * as THREE from 'three/webgpu'
import { CheckpointGate } from './CheckpointGate.js'

const TRACK_RADIUS = 22
const TRACK_INNER_RADIUS = 17
const TRACK_OUTER_RADIUS = 27
const TRACK_SEGMENTS = 128
const GATE_WIDTH = 9

export class RaceTrack
{
    constructor({ scene, center, groundY, physicsWorld, RAPIER, floorCollisionGroup })
    {
        this.scene = scene
        this.physicsWorld = physicsWorld
        this.RAPIER = RAPIER
        this.floorCollisionGroup = floorCollisionGroup
        this.center = { x: center.x, z: center.z }
        this.groundY = groundY
        this.radius = TRACK_RADIUS
        this.group = new THREE.Group()
        this.group.position.set(center.x, groundY, center.z)
        this.gates = new Map()

        this.createRoad()
        this.createPhysicsRoad()
        this.createCheckpoints()
        this.scene.add(this.group)
    }

    createRoad()
    {
        const roadMaterial = new THREE.MeshStandardNodeMaterial({
            color: 0x242a31,
            roughness: 0.96,
            metalness: 0.02,
        })

        const road = new THREE.Mesh(
            new THREE.RingGeometry(TRACK_INNER_RADIUS, TRACK_OUTER_RADIUS, TRACK_SEGMENTS, 1),
            roadMaterial,
        )
        road.rotation.x = -Math.PI * 0.5
        road.position.y = 0.025
        road.receiveShadow = true
        road.castShadow = false
        this.group.add(road)

        const lineMaterial = new THREE.MeshBasicNodeMaterial({
            color: 0xc5d5dc,
            transparent: true,
            opacity: 0.55,
        })

        const laneLine = new THREE.Mesh(
            new THREE.RingGeometry(this.radius - 0.055, this.radius + 0.055, TRACK_SEGMENTS, 1),
            lineMaterial,
        )
        laneLine.rotation.x = -Math.PI * 0.5
        laneLine.position.y = 0.055
        this.group.add(laneLine)

        const innerEdge = new THREE.Mesh(
            new THREE.RingGeometry(TRACK_INNER_RADIUS - 0.12, TRACK_INNER_RADIUS + 0.12, TRACK_SEGMENTS, 1),
            new THREE.MeshBasicNodeMaterial({ color: 0x34d7f2 }),
        )
        innerEdge.rotation.x = -Math.PI * 0.5
        innerEdge.position.y = 0.07
        this.group.add(innerEdge)

        const outerEdge = new THREE.Mesh(
            new THREE.RingGeometry(TRACK_OUTER_RADIUS - 0.12, TRACK_OUTER_RADIUS + 0.12, TRACK_SEGMENTS, 1),
            new THREE.MeshBasicNodeMaterial({ color: 0xe7a74b }),
        )
        outerEdge.rotation.x = -Math.PI * 0.5
        outerEdge.position.y = 0.07
        this.group.add(outerEdge)
    }

    createPhysicsRoad()
    {
        // Use the same annular dimensions as the rendered road. The collision
        // mesh is static and contains only the drivable ring, not its center.
        const geometry = new THREE.RingGeometry(
            TRACK_INNER_RADIUS,
            TRACK_OUTER_RADIUS,
            TRACK_SEGMENTS,
            1,
        )
        geometry.rotateX(-Math.PI * 0.5)

        const sourcePositions = geometry.attributes.position.array
        const vertices = new Float32Array(sourcePositions.length)

        for(let i = 0; i < sourcePositions.length; i += 3)
        {
            vertices[i] = sourcePositions[i] + this.center.x
            vertices[i + 1] = sourcePositions[i + 1] + this.groundY
            vertices[i + 2] = sourcePositions[i + 2] + this.center.z
        }

        const indices = new Uint32Array(geometry.index.array)
        const bodyDescription = this.RAPIER.RigidBodyDesc.fixed()
        const body = this.physicsWorld.createRigidBody(bodyDescription)

        let colliderDescription = this.RAPIER.ColliderDesc
            .trimesh(vertices, indices)
            .setFriction(0.85)
            .setRestitution(0)

        if(typeof this.floorCollisionGroup === 'number')
            colliderDescription = colliderDescription.setCollisionGroups(this.floorCollisionGroup)

        this.physicsWorld.createCollider(colliderDescription, body)
        geometry.dispose()

        this.physicsBody = body
    }

    createCheckpoints()
    {
        const radius = this.radius
        const height = 4.2
        const halfWidth = GATE_WIDTH * 0.5

        const definitions = [
            { id: 'east', x: radius, z: 0, nx: 0, nz: 1, color: 0x35d7ff },
            { id: 'south', x: 0, z: radius, nx: -1, nz: 0, color: 0x35d7ff },
            { id: 'west', x: -radius, z: 0, nx: 0, nz: -1, color: 0x35d7ff },
            { id: 'finish', x: 0, z: -radius, nx: 1, nz: 0, color: 0xffc15a },
        ]

        for(const definition of definitions)
        {
            const gate = new CheckpointGate({
                id: definition.id,
                center: {
                    x: this.center.x + definition.x,
                    y: this.groundY + height * 0.5,
                    z: this.center.z + definition.z,
                },
                normal: { x: definition.nx, z: definition.nz },
                halfWidth,
                minY: height * 0.5,
                maxY: height * 0.5,
            })

            this.gates.set(gate.id, gate)
            this.createGateVisual(definition, halfWidth, height)
        }
    }

    createGateVisual(definition, halfWidth, height)
    {
        const group = new THREE.Group()
        group.position.set(definition.x, 0, definition.z)

        const side = new THREE.Vector3(-definition.nz, 0, definition.nx)
        group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), side)

        const material = new THREE.MeshBasicNodeMaterial({
            color: definition.color,
            transparent: true,
            opacity: 0.82,
        })

        const postGeometry = new THREE.BoxGeometry(0.24, height, 0.24)
        const topGeometry = new THREE.BoxGeometry(halfWidth * 2 + 0.4, 0.28, 0.32)

        const leftPost = new THREE.Mesh(postGeometry, material)
        leftPost.position.set(-halfWidth, height * 0.5, 0)

        const rightPost = new THREE.Mesh(postGeometry, material)
        rightPost.position.set(halfWidth, height * 0.5, 0)

        const topBar = new THREE.Mesh(topGeometry, material)
        topBar.position.set(0, height, 0)

        group.add(leftPost, rightPost, topBar)
        group.position.y = 0
        group.traverse((child) =>
        {
            if(child.isMesh)
            {
                child.castShadow = false
                child.receiveShadow = false
            }
        })

        this.group.add(group)
    }

    getCheckpointList()
    {
        return [...this.gates.values()]
    }

    getStartPosition()
    {
        // Vehicle local forward is +X in Folio's existing vehicle setup.
        return {
            x: this.center.x - 2.5,
            y: this.groundY + 1.15,
            z: this.center.z - this.radius,
        }
    }

    dispose()
    {
        this.group.traverse((child) =>
        {
            if(child.isMesh)
            {
                child.geometry.dispose()
                if(Array.isArray(child.material))
                    child.material.forEach(material => material.dispose())
                else
                    child.material.dispose()
            }
        })

        this.group.removeFromParent()

        if(this.physicsBody)
        {
            this.physicsWorld.removeRigidBody(this.physicsBody)
            this.physicsBody = null
        }

        this.gates.clear()
    }
}
