# LIWAN — Parametric Architectural Typology Explorer

A local, browser-based architectural instrument for exploring the Levantine three-part Liwan house. Built with React, TypeScript, Three.js and SVG. No backend, API key, account, or network service is required at runtime.

## Public application

[Open LIWAN](https://nitaibyg.github.io/liwan-explorer/) · [Source repository](https://github.com/nitaibyg/liwan-explorer)

Pushes to `main` run the geometry tests and TypeScript production build, then deploy to GitHub Pages through `.github/workflows/deploy.yml`.

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build: `npm run build`, then `npm run preview`.

## Use

- Choose one of eight typological presets. Sliders and numeric fields update the shared model, measured in meters.
- Left drag to orbit, right drag to pan, scroll to zoom. Select axonometric, perspective, or top projection.
- The roof, sectional axonometric, and walking controls float under the model. In walking mode, click the model, use WASD or arrow keys to move, drag to look, and press Escape to leave. Eye height defaults to 1.65 m. Collision raycasts test the actual wall meshes at eye and waist heights.
- Plans, sections, and elevations can be enlarged independently; the grid icon opens a four-viewport workspace. Move the section plane below the section drawing.
- The settings panel exposes drawing cut height, dimensions, room labels, camera field of view, eye height, and all live analysis values.
- Enable independent wings by switching off symmetry. Setback and a reduced hall depth create transitional space; rear rooms require space behind the hall. Additional bays extend the building longitudinally. Repeated units share a courtyard. Double-height halls omit upper hall slabs.
- Upper floors are inspected using the floor selector. This version does not generate internal staircases between floors.
- Save, duplicate, compare, and restore studies in local browser storage. Export/import JSON for portable configurations. Undo and redo support Command/Ctrl-Z and Shift-Command/Ctrl-Z.
- Export 3D or drawing PNG, editable vector SVG plan/section/elevation, OBJ, or GLB. Geometry exports use meters and Y-up coordinates. PNG exports are high resolution; drawing SVGs retain vector geometry.

## Geometry and drawing pipeline

`src/parameters.ts` defines and constrains the architectural state. `src/geometry.ts` derives room extents, extruded masonry with arched holes, slabs, courtyard, steps, and closed roof shells with inside/outside surfaces. Flat, barrel, cross-vault, dome, and pitched roofs share a sampled surface engine.

`src/Drawings.tsx` creates floor plans by intersecting the actual wall triangles at the selected cut height. Sections intersect the same wall, slab, and roof meshes. Continuous cut contours become dark poche. Elevations project model edges with midpoint raycast visibility checks. Drawing coordinates are building-relative; the north arrow and 3D site rotation track building orientation.

`src/Viewer.tsx` provides Three.js rendering, shadows, camera controls, clipping, and mesh collision. `src/exports.ts` serializes the shared geometry and drawings. Parameters are the single source of truth; presets are parameter values, not separate models.

## Validation

```sh
npm run build
npm test
```

Geometry tests cover real arch and doorway traversal, wall cuts, closed roof shells, symmetry, all eight presets, double-height slab removal, and seeded extreme parameter combinations.

## Scope

This is a typological research and design tool. Roof surfaces are discretized at 32 intervals; groin vaults use intersecting barrel profiles, domes use a rectangular pendentive-like base. Elevation hidden-line removal tests edge midpoints and is approximate around overlapping volumes. Moving 3D section planes clip surfaces; the 2D sections supply the solid cut poche. Areas derive from clear room extents and slab footprints; interior volume includes numerically integrated vault capacity. Building volume adds the volumes of the masonry, slabs, and roof shells; intersections at wall junctions are not Boolean-unioned, so this is a geometric estimate. Units are juxtaposed along a continuous courtyard. Openings have a 2 mm sill for watertight wall meshes. Ground elevation, steps, and floor visibility are modeled, but the walkthrough uses a fixed selected-floor eye level rather than stair physics.
