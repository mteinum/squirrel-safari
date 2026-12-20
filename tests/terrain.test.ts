import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { addTerrain, groundY, inWater } from "../src/scene/terrain";
import terrain from "../src/data/terrain.json";
import { project } from "../src/data/geo";
import park from "../public/data/park.json";

test("reservoir is level and above Harlem Meer", () => {
  assert.ok(inWater(0, -40));
  assert.ok(inWater(34, -183));
  assert.ok(!inWater(0, 15));
  assert.equal(groundY(0, -40), groundY(5, -42));
  assert.ok(groundY(0, -40) > groundY(34, -183));
  assert.equal(terrain.water.length, 7);
});

test("rendered surface and marker heights agree across the park", () => {
  const scene = new THREE.Scene();
  addTerrain(
    scene,
    park.geometry.coordinates.map((poly) =>
      poly.map((r) => r.map(([lon, lat]) => project(lon, lat))),
    ),
  );
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  for (const [x, z] of [
    [0.15, -41.6],
    [17.7, 31.5],
    [-14.1, 129.7],
    [10.3, -135.2],
  ]) {
    ray.set(new THREE.Vector3(x, 20, z), down);
    const hit = ray.intersectObject(scene.children[0])[0];
    assert.ok(hit && Math.abs(hit.point.y - groundY(x, z)) < 1e-5);
  }
});
