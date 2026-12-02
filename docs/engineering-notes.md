# NIGHTSHIFT engineering notes

## Current base

The development branch is based on the public `brunosimon/folio-2025` project.
The original `main` branch is kept unchanged; feature work belongs on
`nightshift-dev`.

## Runtime architecture found in Folio

- `sources/Game/Game.js` is the composition root and constructs the runtime
  systems in dependency order.
- `Ticker.js` dispatches ordered tick events. The current schedule runs input
  and player intent before the vehicle controller, Rapier physics, vehicle
  state sampling, camera, visual vehicle, environment/effects, audio, and
  rendering.
- `Physics/Physics.js` owns the Rapier world, collision groups, colliders,
  and the single physics-world step.
- `Physics/PhysicsVehicle.js` owns the chassis rigid body, Rapier vehicle
  controller, four wheel definitions, suspension, steering, engine force,
  braking, boost, and recovery checks.
- `World/VisualVehicle.js` maps the physical vehicle state to the GLTF model.
  It also owns visual wheel transforms, lights, paint choices, boost trails,
  and tire marks.
- `View.js` owns the chase/free camera, smoothed focus point, camera roll,
  zoom, cinematic blending, and speed-line target.
- `Rendering.js` owns WebGPURenderer initialization and the TSL render
  pipeline (Bloom and the lightweight depth-of-field pass).
- `ResourcesLoader.js` caches resources and configures GLTF, Draco, and KTX2
  loaders. The asset compression script is `scripts/compress.js`.

## Important implementation constraints

1. Preserve the existing tick ordering unless a deliberate dependency change
   is made and tested.
2. Keep physics state and visual transforms separate. Cosmetic customization
   must not silently change collision geometry or vehicle tuning.
3. Keep race logic deterministic and independent of Three.js, DOM, and wall
   clock APIs. Pass elapsed-time timestamps into race-state methods.
4. Build track/checkpoint collision data separately from its visual meshes.
5. Introduce race features incrementally; first prove one controllable car and
   one short closed circuit before adding traffic, opponents, or a garage.
6. Profile draw calls, triangles, texture memory, and frame time before adding
   expensive post-processing or dense scenery.

## Branch experiments reviewed

- `physics-jolt` is an old experiment based on a much earlier snapshot. It is
  not a suitable merge base for the current fork.
- `rapier-custom-raycast-vehicle` contains a substantial custom raycast
  vehicle implementation, but it belongs to an older Folio architecture
  (`entities` / `groundData`) and imports `@dimforge/rapier3d-compat`.
  Treat it as a physics reference, not as code to merge wholesale.

## First implementation slice

`sources/Game/Racing/RaceProgress.js` is a deterministic, renderer-independent
race-state model. It validates ordered checkpoints, rejects out-of-order
passes, tracks lap times, and completes a race after the configured lap count.
Its tests run with Node's built-in test runner via `npm test`.
