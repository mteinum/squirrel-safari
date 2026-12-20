import * as THREE from "three";
import data from "../data/terrain.json";
import { insidePolygon } from "../data/geo";

type Point = { x: number; z: number };
const width = 97;
const elevation = Uint8Array.from(atob(data.heights), (c) => c.charCodeAt(0));
// Quarter metres, relative to 15 m, with 2.4× vertical exaggeration.
const height = (value: number) => (value / 4 - 15) * 0.24;

export function groundY(x: number, z: number) {
  const u = THREE.MathUtils.clamp(x + 48, 0, width - 1);
  const v = THREE.MathUtils.clamp(z + 205, 0, elevation.length / width - 1);
  const i = Math.min(width - 2, Math.floor(u)),
    j = Math.min(elevation.length / width - 2, Math.floor(v));
  const a = j * width + i,
    dx = u - i,
    dz = v - j;
  // Match the two triangles in each cell, including their shared diagonal.
  const b = elevation[a + 1],
    c = elevation[a + width];
  return height(
    dx + dz <= 1
      ? elevation[a] * (1 - dx - dz) + b * dx + c * dz
      : elevation[a + width + 1] * (dx + dz - 1) + b * (1 - dz) + c * (1 - dx),
  );
}

const lakes = data.water.map(({ rings, level }) => ({
  rings: rings.map((ring) => ring.map(([x, z]) => ({ x, z }))),
  y: height(level),
}));
export function inWater(x: number, z: number) {
  return lakes.some(
    ({ rings }) =>
      insidePolygon(x, z, rings[0]) &&
      !rings.slice(1).some((r) => insidePolygon(x, z, r)),
  );
}

export function addTerrain(scene: THREE.Scene, polygons: Point[][][]) {
  const vertices: number[] = [],
    colours: number[] = [],
    indices: number[] = [];
  const low = new THREE.Color(0x55845a),
    high = new THREE.Color(0xacc06c);
  const point = (x: number, z: number) => {
    const y = groundY(x, z);
    vertices.push(x, y, z);
    const slope = Math.hypot(groundY(x + 1, z) - y, groundY(x, z + 1) - y);
    const color = low
      .clone()
      .lerp(high, THREE.MathUtils.clamp(0.43 + y * 0.09, 0, 1));
    color.multiplyScalar(1 - Math.min(0.32, slope * 0.42));
    colours.push(color.r, color.g, color.b);
  };
  for (let i = 0; i < elevation.length; i++)
    point((i % width) - 48, Math.floor(i / width) - 205);
  for (const [row, start, end] of data.runs) {
    for (let i = row * width + start; i < row * width + end; i++)
      indices.push(i, i + width, i + 1, i + 1, i + width, i + width + 1);
  }
  for (const [x, z] of data.rim) point(x, z);
  for (let i = 0; i < data.indices.length; i += 3) {
    const a = data.indices[i],
      b = data.indices[i + 1],
      c = data.indices[i + 2];
    const [x, z] = data.rim[a],
      [u, v] = data.rim[b],
      [s, t] = data.rim[c];
    const flip = (u - x) * (t - z) > (v - z) * (s - x);
    indices.push(
      elevation.length + a,
      elevation.length + (flip ? c : b),
      elevation.length + (flip ? b : c),
    );
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  ground.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  ground.setIndex(indices);
  ground.computeVertexNormals();
  const mesh = new THREE.Mesh(
    ground,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  mesh.receiveShadow = true;
  scene.add(mesh);

  const walls: number[] = [];
  for (const polygon of polygons)
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1],
          b = ring[i],
          ay = groundY(a.x, a.z),
          by = groundY(b.x, b.z);
        walls.push(
          a.x,
          ay,
          a.z,
          b.x,
          by,
          b.z,
          a.x,
          -5,
          a.z,
          b.x,
          by,
          b.z,
          b.x,
          -5,
          b.z,
          a.x,
          -5,
          a.z,
        );
      }
    }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.Float32BufferAttribute(walls, 3));
  wall.computeVertexNormals();
  scene.add(
    new THREE.Mesh(
      wall,
      new THREE.MeshStandardMaterial({
        color: 0xb28859,
        side: THREE.DoubleSide,
      }),
    ),
  );

  const water = new THREE.MeshStandardMaterial({
    color: 0x409ba4,
    roughness: 0.6,
  });
  const edge = new THREE.LineBasicMaterial({ color: 0xb4e4c6 });
  const glints = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 8),
    new THREE.MeshStandardMaterial({ color: 0xa4dcda }),
    lakes.length * 16,
  );
  const ripple = new THREE.Object3D();
  ripple.rotation.x = -Math.PI / 2;
  let count = 0;
  for (const { rings, y } of lakes) {
    const paths = rings.map((r) => r.map((p) => new THREE.Vector2(p.x, -p.z)));
    const shape = new THREE.Shape(paths[0]);
    shape.holes = paths.slice(1).map((r) => new THREE.Path(r));
    const lake = new THREE.Mesh(new THREE.ShapeGeometry(shape), water);
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = y + 0.15;
    lake.receiveShadow = true;
    scene.add(lake);
    for (const ring of rings) {
      scene.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(
            ring.map((p) => new THREE.Vector3(p.x, y + 0.18, p.z)),
          ),
          edge,
        ),
      );
    }
    const box = new THREE.Box2().setFromPoints(paths[0]);
    const size = box.getSize(new THREE.Vector2());
    const length = Math.min(2, size.x * 0.055);
    for (let i = 1, n = 0; i < 100 && n < 16; i++) {
      const x = box.min.x + size.x * ((i * 0.618034) % 1),
        z = -box.min.y - size.y * ((i * 0.414214) % 1);
      if (![-length, 0, length].every((dx) => inWater(x + dx, z))) continue;
      ripple.position.set(x, y + 0.2, z);
      ripple.scale.set(length * (0.55 + (i % 4) * 0.15), 0.12, 1);
      ripple.updateMatrix();
      glints.setMatrixAt(count++, ripple.matrix);
      n++;
    }
  }
  glints.count = count;
  scene.add(glints);
}
