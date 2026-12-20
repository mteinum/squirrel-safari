# Squirrel Safari

A warm, playful **Tiny Ranger Field Guide** to the **2018 Central Park Squirrel Census**, built around an interactive autumn diorama. Explore real sighting locations, open field notes, filter the census, collect five discovery acorns and keep a local notebook. A searchable, paginated index provides the same observations without WebGL.

Built with Vite, strict TypeScript, Three.js and native HTML controls. No React, backend or account. Census data is bundled locally; optional Google Analytics loads only after visitor consent.

![Squirrel Safari with the Central Park diorama and field notebook](artifacts/field-guide-1440.png)

## Run locally

Requires **Node.js 22.12+**, npm and a modern browser. From this directory:

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. Mouse: drag to orbit, right-drag to pan, scroll to zoom. Touch: one finger to orbit; two fingers to pan/pinch. Camera buttons and the observation index provide keyboard alternatives.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

Preview opens at **http://127.0.0.1:4173/**. Builds and ordinary browsing use the bundled snapshots, with no census API request. Install dependencies once before offline development; this is not an offline service-worker app.

## Tiny Ranger Field Guide

The desktop park occupies 72% of the workspace, alongside a paper-toned notebook. On mobile, the notebook becomes an expandable bottom sheet. Explore, Field Notes, Missions and Notebook share the same observation state.

- **Field Kit:** quick chips for common coats, behaviours, shifts and dates. Each `+` reveals the complete original filter. All choices combine with the observation index search; Reset clears them together.
- **Find me a squirrel:** selects a real observation from the current results and moves the existing camera to it. The floating card shows its recorded coat, activity and location; open the field observation for all flags, observer notes and sharing.
- **Field nicknames:** deterministic aliases derived from internal observation IDs, displayed as playful nicknames. They are never written into census records or saved as animal identities.
- **Squirrel Vision:** dims the scene materials and highlights matching instanced markers. At most eight interactive acorn pins help with discovery; the complete census remains available through the existing markers and index. Vision requires no continuous render loop.
- **Acorn progress:** uses the five existing missions and the existing local notebook storage. No account or new dependencies.
- **Selected squirrel animation:** the highlighted squirrel acts out its recorded behaviour, with articulated paws, head and tail. Running, chasing, climbing, eating, foraging and human reactions have distinct gestures; tail signals and three visual vocalizations can play alongside them. Closing the featured card deselects it and restores its ordinary marker.

Theme tokens and responsive layouts live in `src/field-guide.css`. Presentation helpers live in `src/field-guide.ts`. Reduced-motion settings skip camera travel; chips expose their selected state, advanced filters retain keyboard focus, and a collapsed mobile sheet removes its contents from the tab order.

## Refresh the bundled data

```sh
npm run data:refresh
npm run data:park
npm test
npm run build
```

The scripts require `curl` and internet access; curl honours your shell's standard proxy variables. They write temporary files and replace each snapshot only after validation. Review and commit changed snapshots and metadata together.

`data:refresh` requests explicit **1,000-row pages**, ordered by `unique_squirrel_id ASC, :id ASC`, until the last page, then independently checks the API's count. If pagination or the count check fails, it tries NYC's official full `rows.json` export and maps its column metadata. Neither path fabricates observations. An approximately 3,023-row sanity check warns about source changes without hardcoding the application total. Empty exports and missing IDs fail without overwriting the existing snapshot.

`data:park` selects NYC Parks property **M010** from Functional Parkland, with explicit ordering and a 100-row limit for this single property. It preserves all returned polygon coordinates and holes.

## Provenance and transformations

| Asset                     | Source                                                                                                                                                                                                                                            | Snapshot                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `public/data/census.json` | [2018 Central Park Squirrel Census — The Squirrel Census / NYC Open Data](https://data.cityofnewyork.us/Environment/2018-Central-Park-Squirrel-Census-Squirrel-Data/vfnx-vebw); [JSON API](https://data.cityofnewyork.us/resource/vfnx-vebw.json) | Retrieved **2026-09-11**, 3,023 records, zero rejected coordinates |
| `public/data/park.json`   | [Functional Parkland — NYC Department of Parks & Recreation / NYC Open Data](https://data.cityofnewyork.us/Recreation/Functional-Parkland/xhvt-s4va)                                                                                              | Retrieved **2026-09-11**, three polygons for Central Park          |

The snapshots also contain precise UTC retrieval timestamps, source URLs and transformation metadata. Source attribution is visible in the interface. The current park boundary is a geographic reference, not a reconstruction of its exact 2018 extent.

- Preserve original observation ID as `observationId`. Five records repeat an earlier source ID; all are retained. Internal `id` keys use `~2` suffixes in the stable source order where needed, for unambiguous selection, notebook entries and links. Displayed IDs remain the originals. A future source revision that reorders duplicate records may affect suffix links; retain a snapshot if long-term immutable links are needed.
- Parse actual eight-character **MMDDYYYY** dates to validated ISO dates. Invalid or absent dates become `null`; display uses UTC to avoid shifting the calendar day.
- Convert booleans and `"TRUE"`/`"FALSE"` strings to `true`/`false`; missing or unrecognised values remain `null`. **No** and **Unknown** remain distinct in each field card's full flag list.
- Preserve primary/highlight coat colours, age, location, shifts, all five activity flags, three human-reaction flags, three vocalisation flags and two tail flags.
- Preserve `specific_location`, `other_activities`, `other_interactions`, `color_notes` and the combined coat description. The normaliser also accepts `other_comments` if present in a future export. Source text is trimmed and rendered using `textContent`, never interpolated into HTML.
- Preserve raw `above_ground_sighter`; parse only nonnegative numeric text as height. The API metadata does not specify a measurement unit, so the interface displays the source number with ‘units unspecified’ rather than assuming feet or metres. `FALSE`, blanks and ambiguous values remain unknown height rather than being interpreted as zero. Heights do **not** control model elevation; markers follow the local terrain regardless of the reported height.
- Reject non-finite, missing, swapped or out-of-NYC coordinates (longitude −74.1…−73.8; latitude 40.6…40.95), reporting the count. This is deliberately broader than the park boundary so park-edge records are not silently dropped. Keep valid original longitude and latitude without snapping to paths or trees.

## Geography and visual limitations

`src/data/geo.ts` projects WGS84 longitude/latitude into local metric east/north coordinates around **40.7829° N, 73.9654° W**, using the ellipsoid's local east and north radii of curvature. A 29° rotation aligns the long park axis; **one scene unit equals ten metres**, uniformly in both horizontal directions. This short-range tangent-plane approximation is suitable for the park's roughly four-kilometre length, not citywide surveying. Both the official park boundary and sightings use exactly the same projection. The compass follows the camera.

**Terrain and water.** The bundled grid samples [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (USGS, Terrarium zoom 15) every ten metres in local coordinates. Sampling interval does not imply survey accuracy. Elevation is quantised to 0.25 m and displayed at 2.4× vertical scale relative to 15 m. The seven larger water bodies use simplified [NYC Planimetric Database hydrography](https://data.cityofnewyork.us/d/pjs3-c3z5) outlines with islands. Water levels approximate the median interior elevation, with smoothed banks. Small streams and fountains are omitted. The jagged outer grid cells are trimmed to the park boundary. Trees, sightings and camera targets sample the same surface. No tile requests are made at runtime.

To rebuild `src/data/terrain.json` after changing the park boundary, run `python scripts/terrain.py` with Python 3, NumPy, Pillow, Shapely 2.1+ (GEOS 3.10+) and curl. The script requires internet access. The snapshot was generated on 2026-12-20.

**Trees, paths, model sizes and acorns are illustrative.** They are not surveyed features and may overlap real sightings. Selected-squirrel gestures interpret recorded behaviour flags; their small paths, timing and food props are illustrative, not reconstructed movements. Other models and the portrait retain a static decorative pose. Above-ground observations are not reconstructed in 3D. Lighting suggests autumn; it does not reconstruct time of day. These are historical **sightings**, potentially of the same animal, not live positions, movement tracks or a precise population count.

At wide zoom, every matching record has an instanced colour marker. Dense/overlapping markers can obscure one another; use filtering, zoom or the complete index to resolve them. Close views show at most 28 nearby shared squirrel models (12 on mobile), plus a highlighted selected squirrel. The selected sighting remains visible even when it falls outside current filters, with an explicit card notice. A separate portrait renderer runs only when its card needs rendering.

## Architecture and lifecycle

- `scripts/refresh-data.ts`, `scripts/refresh-park.ts`: reproducible source acquisition; no build hooks or runtime downloads.
- `src/data/types.ts`, `normalize.ts`, `geo.ts`: schema, pure transformations and projection.
- `src/state.ts`: AND filters, selection, random matching selection, mission rules and versioned defensive local storage.
- `src/ui.ts`: static interface template and safe text-based record rendering.
- `src/app.ts`: exported mount/cleanup, loading and fallback states, state-to-interface wiring, deep links and clipboard handling.
- `src/analytics.ts`, `analytics-consent.ts`: standalone-page Google Analytics and defensive, expiring consent storage. Analytics is separate from the embeddable application and disabled in the normal development entry point.
- `src/celebration.ts`: brief badge rewards using native browser animations, with capped acorn/leaf/spark particles and a static reduced-motion alternative. Newly earned missions trigger rewards; restored or repeated discoveries do not. Multiple badges share one reward, and the fifth badge completes the trail. Escape, reset, tab hiding and cleanup cancel the effect.
- `src/scene/scene.ts`, `squirrel.ts`: lazy-loaded Three.js scene, shared procedural resources, instancing, raycasting, camera and portrait.
- `src/scene/animation/state.ts`, `motions.ts`, `controller.ts`: immutable census-to-animation adapter, procedural motion layers and one selected-actor controller. Observation-seeded sequences last 4–5.5 seconds, followed by 8–15 seconds containing a short idle gesture and stationary pauses. Physical activities alternate with locomotion when both are recorded; tail and vocal layers remain independent. All movement is relative to an unchanged observation anchor. Three reusable wave meshes provide silent vocalization effects.
- `src/styles.css`: shared experience styles, importing `src/field-guide.css` for the notebook theme and responsive layouts; `src/standalone.css`: standalone page reset.
- `src/field-guide.ts`: stable nicknames, human-readable labels, activity captions and result-count copy.

The scene caps pixel ratio (2 desktop / 1.5 mobile), reduces mobile decorations and renders on demand. Camera transitions and the single selected squirrel share its existing frame callback. Stationary animation pauses use one wake-up timer; hiding the scene/tab pauses the controller. Non-selected squirrels never animate. Reduced motion uses static behaviour poses without repetitive movement, effects or scheduled animation work. The expanded mobile notebook crops the canvas while preserving the selected squirrel's apparent size. Badge celebrations are separate DOM overlays lasting under four seconds, with at most 44 particles (20 on compact park views) and no render loop. Reduced-motion preferences skip transitions and display a stationary reward card. Cleanup aborts fetches and DOM listeners, removes camera/media/visibility listeners, disconnects resize/intersection observers, cancels frame callbacks, timers and reward animations, and disposes controls, instances, geometry, materials, shadow maps and both WebGL renderers/contexts.

Discoveries use `squirrel-safari:discoveries:v1` in localStorage. Corrupt/version-mismatched data, stale IDs, security exceptions and quota failures are handled defensively. Reset clears only this experience's discoveries. Progress is not synced between devices or live between open tabs. A deep link uses `?squirrel=<internal-id>` and preserves unrelated URL parameters.

## Deployment to squirrel.teinum.no

The GitHub Actions workflow builds for **https://squirrel.teinum.no/** and deploys through SSH/rsync after successful main-branch builds. See the [cPanel setup guide](docs/deployment.md) for repository variables, SSH secrets and the document-root setting. The default local Vite base remains `./`.

```sh
BASE_PATH=/ npm run build
BASE_PATH=/ npm run preview
```

Open **http://127.0.0.1:4173/**. Serve the app directory with its trailing slash; query-string sighting links need no special rewrite routes.

Facebook and other link previews use a custom illustrated share image and static metadata in `index.html`. See [social sharing](docs/social-sharing.md) for the artwork, public URL configuration, preview limitations and Facebook cache refresh instructions.

## Optional analytics

Production builds use the same Google Analytics measurement ID as `teinum.no`, with an explicit opt-in before loading Google's script. Visitors can choose **Necessary only** or **Allow analytics**, and reopen **Privacy settings** in the field-guide footer. Choices are saved in this browser for one year; the notebook works independently. See [analytics setup and verification](docs/analytics.md).

## Continuous integration and dependency updates

The [Build workflow](.github/workflows/build.yml) runs on pull requests, pushes to `main`, and manual dispatches. It uses Node.js 22, installs the lockfile with `npm ci`, runs the data/state and deployment-script tests, and builds the application for `/` with strict TypeScript checking. Successful builds upload `dist/` as the `squirrel-safari-dist` artifact for 14 days. CI uses the bundled census snapshots. Successful pushes or manual runs on `main` then deploy that artifact to cPanel using the configured credentials; pull requests only build and test.

[Dependabot](.github/dependabot.yml) checks npm dependencies and GitHub Actions every Monday at 08:00 Europe/Oslo. Three.js and its types are updated together; other development dependencies group minor and patch updates. Workflow actions are pinned to release commits and updated by Dependabot.

## Browser checks

```sh
npx playwright install chromium
# Start npm run dev in another terminal, then:
npm run test:browser
```

The suite uses an isolated Chromium profile and software WebGL, not your regular browser profile. It covers desktop/mobile layout, selection, filtering, clipboard/deep links, all five missions, local persistence/reset, keyboard index access, pagination, reduced motion, failed-data retry and forced WebGL/storage/clipboard failures. Screenshots are written to `artifacts/`.

The Three.js scene is a lazy chunk of about 606 kB (156 kB gzip); Vite reports its standard 500 kB advisory. The accessible interface loads separately. Real-device Safari/iOS and assistive-technology testing are still recommended before moving this prototype into the main site.

## Validation record

Selected-squirrel animation was checked on 2026-09-12 with a production build, all 20 unit/deployment tests and all 43 Chromium browser scenarios. Animation coverage exercises each of the 13 recorded behaviours plus idle, selection replacement, restored markers, stationary intervals, hidden-tab pause, reduced motion, mobile sheet visibility and cleanup with no remaining timers, frames or canvases. The test-only `tests/browser/animation-lab.html` instruments the existing scene without adding a production debug UI. Per-behaviour tests isolate one genuinely recorded flag in a cloned network fixture; ordinary application data is unchanged. Review screenshots are saved as `artifacts/animation-*.png`.

The field-guide redesign was checked on 2026-09-12 with the production build, 15 unit/deployment tests and all 24 Chromium browser tests, including layouts at 1440×1000, 1280×800 and 390×844 (plus the existing 320px check). Additional scenarios exercise every filter through the advanced controls, filtered random selection, generated names, empty results, mobile sheet keyboard operation and Squirrel Vision returning to idle rendering. Review screenshots are saved as `artifacts/field-guide-*.png`.

Validated locally on 2026-09-11: strict TypeScript checking, eight data/state tests, ten Chromium browser scenarios, and a separate production smoke test at `/squirrels/`. Normal scene and deep-link checks reported no browser errors or missing assets. Forced-failure scenarios intentionally produce diagnostic warnings. Desktop (1440×1000), mobile (390×844), and narrow mobile (320×640) were exercised; screenshots are in `artifacts/`. Mount/remount testing checks that canvases, observed targets and scheduled frames are released.

Deployment changes were additionally checked with three SSH deployment-script tests (11 focused tests in total), a production build and a Chromium production/deep-link smoke test at `/squirrel/`. Remote SSH and rsync are stubbed in those tests; they do not verify a live cPanel deployment.

Badge celebrations have five additional Chromium scenarios covering first-time rewards, repeated/restored discoveries, simultaneous badges, desktop/mobile layouts, expiry, reduced motion without WebGL, resetting, the full collection and unmount/remount cleanup. Reward screenshots are saved as `artifacts/badge-celebration-*.png`.

## License

The application code is licensed under the [MIT License](LICENSE). Copyright © 2026 Morten Teinum. Third-party dependencies, census data and geographic data retain their original licenses and source terms; see the provenance information above.

## Contact

Morten Teinum — [morten@teinum.no](mailto:morten@teinum.no)
