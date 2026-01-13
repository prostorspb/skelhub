/**
 * SKEL_CAD Developer Test Script
 * Генерирует тестовые SCAD файлы и отчёты для инспекции
 * Запуск: npm run dev:test
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// === ТИПЫ (копия из types.ts для Node.js) ===

interface Node {
  id: string;
  position: [number, number, number];
}

interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  materialId: string;
}

interface Material {
  id: string;
  name: string;
  form: 'tube' | 'solid';
  shape: 'round' | 'square' | 'polygon';
  sides?: number;
  outerDimension: number;
  innerDiameter: number;
  insertionDepth: number;
  connectionType: 'sleeve' | 'peg';
  color: string;
}

interface Panel {
  id: string;
  nodeIds: string[];
  thickness: number;
  offset: number;
  color: string;
  opacity: number;
}

interface ConnectorConfig {
  baseSize: number;
  taper: number;
  thickening: number;
  neckLength: number;
  primitiveShape: 'sphere' | 'cube' | 'polygon';
}

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  details?: any;
}

// === ТЕСТОВЫЕ ДАННЫЕ ===

const TEST_NODES: Record<string, Node> = {
  n0: { id: 'n0', position: [-50, 0, -50] },
  n1: { id: 'n1', position: [50, 0, -50] },
  n2: { id: 'n2', position: [50, 0, 50] },
  n3: { id: 'n3', position: [-50, 0, 50] },
  apex: { id: 'apex', position: [0, 80, 0] }
};

const TEST_MATERIALS: Record<string, Material> = {
  mat1: {
    id: 'mat1',
    name: 'Cocktail Straw',
    form: 'tube',
    shape: 'round',
    outerDimension: 6,
    innerDiameter: 4,
    insertionDepth: 8,
    connectionType: 'peg',
    color: '#ef4444'
  },
  mat2: {
    id: 'mat2',
    name: 'Hex Pencil',
    form: 'solid',
    shape: 'polygon',
    sides: 6,
    outerDimension: 7,
    innerDiameter: 0,
    insertionDepth: 10,
    connectionType: 'sleeve',
    color: '#fbbf24'
  }
};

const TEST_EDGES: Record<string, Edge> = {
  e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', materialId: 'mat1' },
  e1: { id: 'e1', fromNode: 'n1', toNode: 'n2', materialId: 'mat1' },
  e2: { id: 'e2', fromNode: 'n2', toNode: 'n3', materialId: 'mat1' },
  e3: { id: 'e3', fromNode: 'n3', toNode: 'n0', materialId: 'mat1' },
  e4: { id: 'e4', fromNode: 'n0', toNode: 'apex', materialId: 'mat2' },
  e5: { id: 'e5', fromNode: 'n1', toNode: 'apex', materialId: 'mat2' },
  e6: { id: 'e6', fromNode: 'n2', toNode: 'apex', materialId: 'mat2' },
  e7: { id: 'e7', fromNode: 'n3', toNode: 'apex', materialId: 'mat2' }
};

const TEST_PANEL: Panel = {
  id: 'panel1',
  nodeIds: ['n1', 'n2', 'apex'],
  thickness: 2,
  offset: 0,
  color: '#3b82f6',
  opacity: 0.8
};

const TEST_PANEL_GAP2: Panel = {
  id: 'panel2',
  nodeIds: ['n1', 'n2', 'apex'],
  thickness: 2,
  offset: 2,  // Small gap
  color: '#10b981',
  opacity: 0.8
};

const TEST_PANEL_GAP5: Panel = {
  id: 'panel3',
  nodeIds: ['n1', 'n2', 'apex'],
  thickness: 2,
  offset: 5,  // Larger gap for more visible shadows
  color: '#f59e0b',
  opacity: 0.8
};

const TEST_CONNECTOR_CONFIG: ConnectorConfig = {
  baseSize: 12,
  taper: 0.3,
  thickening: 0.2,
  neckLength: 15,
  primitiveShape: 'sphere'
};

const TEST_TOLERANCE = 0.2;

// === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===

class Vector3 {
  x: number; y: number; z: number;
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  sub(v: Vector3) { return new Vector3(this.x - v.x, this.y - v.y, this.z - v.z); }
  add(v: Vector3) { return new Vector3(this.x + v.x, this.y + v.y, this.z + v.z); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  multiplyScalar(s: number) { this.x *= s; this.y *= s; this.z *= s; return this; }
  divideScalar(s: number) { this.x /= s; this.y /= s; this.z /= s; return this; }
  normalize() {
    const l = Math.sqrt(this.x*this.x + this.y*this.y + this.z*this.z);
    if (l > 0) { this.x /= l; this.y /= l; this.z /= l; }
    return this;
  }
  cross(v: Vector3) {
    return new Vector3(
      this.y * v.z - this.z * v.y,
      this.z * v.x - this.x * v.z,
      this.x * v.y - this.y * v.x
    );
  }
  dot(v: Vector3) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  length() { return Math.sqrt(this.x*this.x + this.y*this.y + this.z*this.z); }
  distanceTo(v: Vector3) { return this.clone().sub(v).length(); }
}

class Vector2 {
  x: number; y: number;
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  sub(v: Vector2) { return new Vector2(this.x - v.x, this.y - v.y); }
  add(v: Vector2) { return new Vector2(this.x + v.x, this.y + v.y); }
  clone() { return new Vector2(this.x, this.y); }
  multiplyScalar(s: number) { this.x *= s; this.y *= s; return this; }
  normalize() {
    const l = Math.sqrt(this.x*this.x + this.y*this.y);
    if (l > 0) { this.x /= l; this.y /= l; }
    return this;
  }
  length() { return Math.sqrt(this.x*this.x + this.y*this.y); }
  distanceTo(v: Vector2) { return Math.sqrt((this.x-v.x)**2 + (this.y-v.y)**2); }
}

function vec3FromPos(pos: [number, number, number]): Vector3 {
  return new Vector3(pos[0], pos[1], pos[2]);
}

// === ГЕНЕРАТОРЫ SCAD ===

function getProfileCode(mat: Material, mode: 'hole' | 'peg', tolerance: number, height: number): string {
  let dim = mode === 'hole' ? mat.outerDimension + tolerance : mat.innerDiameter - tolerance;
  if (dim <= 0) dim = 1;

  if (mat.shape === 'round') {
    return `cylinder(h=${height}, d=${dim}, $fn=32);`;
  } else if (mat.shape === 'square') {
    return `translate([0,0,${height/2}]) cube([${dim}, ${dim}, ${height}], center=true);`;
  } else if (mat.shape === 'polygon') {
    return `cylinder(h=${height}, d=${dim}, $fn=${mat.sides || 6});`;
  }
  return `cylinder(h=${height}, d=${dim});`;
}

function getRotationMatrix(origin: Vector3, target: Vector3): string {
  const direction = target.clone().sub(origin).normalize();
  if (direction.length() === 0) return `[ [1,0,0,0], [0,1,0,0], [0,0,1,0], [0,0,0,1] ]`;

  // Simplified rotation matrix (Z-up to direction)
  const up = new Vector3(0, 0, 1);
  const axis = up.cross(direction);
  const angle = Math.acos(Math.max(-1, Math.min(1, up.dot(direction))));

  if (axis.length() < 0.0001) {
    if (direction.z > 0) return `[ [1,0,0,0], [0,1,0,0], [0,0,1,0], [0,0,0,1] ]`;
    return `[ [1,0,0,0], [0,-1,0,0], [0,0,-1,0], [0,0,0,1] ]`;
  }

  axis.normalize();
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  const x = axis.x, y = axis.y, z = axis.z;

  return `[ [${t*x*x+c}, ${t*x*y-s*z}, ${t*x*z+s*y}, 0], [${t*x*y+s*z}, ${t*y*y+c}, ${t*y*z-s*x}, 0], [${t*x*z-s*y}, ${t*y*z+s*x}, ${t*z*z+c}, 0], [0, 0, 0, 1] ]`;
}

function generateConnectorSCAD(nodeId: string): string {
  const node = TEST_NODES[nodeId];
  if (!node) return '// Node not found';

  const nodeVec = vec3FromPos(node.position);
  const connectedEdges = Object.values(TEST_EDGES).filter(
    e => e.fromNode === nodeId || e.toNode === nodeId
  );

  const { baseSize, taper, thickening, neckLength } = TEST_CONNECTOR_CONFIG;
  const startOffset = baseSize / 2;

  let scad = `// SKEL_CAD Connector Export: ${nodeId}\n`;
  scad += `// Position: [${node.position.join(', ')}]\n`;
  scad += `// Connected edges: ${connectedEdges.length}\n\n`;

  scad += `module connector_${nodeId.replace(/-/g, '_')}() {\n`;
  scad += `  difference() {\n`;
  scad += `    union() {\n`;
  scad += `      // Center sphere\n`;
  scad += `      sphere(d=${baseSize}, $fn=32);\n\n`;

  // Generate legs for each connected edge
  connectedEdges.forEach((edge, idx) => {
    const otherId = edge.fromNode === nodeId ? edge.toNode : edge.fromNode;
    const otherNode = TEST_NODES[otherId];
    const mat = TEST_MATERIALS[edge.materialId];
    if (!otherNode || !mat) return;

    const otherVec = vec3FromPos(otherNode.position);
    const dist = nodeVec.distanceTo(otherVec);
    const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';
    const gripLen = Math.max(mat.insertionDepth, mat.outerDimension);
    const maxAllowedNeck = Math.max(0, (dist / 2) - startOffset - (isPeg ? 0 : gripLen));
    const effNeck = Math.min(neckLength, maxAllowedNeck);

    const matrix = getRotationMatrix(nodeVec, otherVec);

    scad += `      // Leg ${idx + 1}: to ${otherId} (${mat.name}, ${isPeg ? 'peg' : 'sleeve'})\n`;

    if (!isPeg) {
      // Sleeve connector
      const totalArmLen = startOffset + effNeck + gripLen;
      const endRadius = mat.outerDimension * (1 + thickening) / 2;
      scad += `      multmatrix(m=${matrix})\n`;
      scad += `        cylinder(h=${totalArmLen.toFixed(2)}, d1=${(baseSize * (1-taper*0.5)).toFixed(2)}, d2=${(endRadius * 2).toFixed(2)}, $fn=32);\n`;
    } else {
      // Peg connector
      const legLen = startOffset + effNeck;
      scad += `      multmatrix(m=${matrix}) {\n`;
      scad += `        cylinder(h=${legLen.toFixed(2)}, d1=${(baseSize * (1-taper*0.5)).toFixed(2)}, d2=${mat.outerDimension}, $fn=32);\n`;
      scad += `        translate([0, 0, ${legLen.toFixed(2)}])\n`;
      scad += `          ${getProfileCode(mat, 'peg', TEST_TOLERANCE, mat.insertionDepth)}\n`;
      scad += `      }\n`;
    }
  });

  scad += `    }\n`;

  // Holes for sleeve connectors
  scad += `\n    // Holes for sleeve connections\n`;
  connectedEdges.forEach((edge, idx) => {
    const otherId = edge.fromNode === nodeId ? edge.toNode : edge.fromNode;
    const otherNode = TEST_NODES[otherId];
    const mat = TEST_MATERIALS[edge.materialId];
    if (!otherNode || !mat) return;

    const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';
    if (isPeg) return; // No hole needed for peg

    const otherVec = vec3FromPos(otherNode.position);
    const dist = nodeVec.distanceTo(otherVec);
    const gripLen = Math.max(mat.insertionDepth, mat.outerDimension);
    const maxAllowedNeck = Math.max(0, (dist / 2) - startOffset - gripLen);
    const effNeck = Math.min(neckLength, maxAllowedNeck);
    const totalArmLen = startOffset + effNeck + gripLen;
    const holeStart = totalArmLen - mat.insertionDepth;

    const matrix = getRotationMatrix(nodeVec, otherVec);

    scad += `    // Hole ${idx + 1}: for ${otherId}\n`;
    scad += `    multmatrix(m=${matrix})\n`;
    scad += `      translate([0, 0, ${holeStart.toFixed(2)}])\n`;
    scad += `        ${getProfileCode(mat, 'hole', TEST_TOLERANCE, mat.insertionDepth + 1)}\n`;
  });

  scad += `  }\n`;
  scad += `}\n\n`;
  scad += `connector_${nodeId.replace(/-/g, '_')}();\n`;

  return scad;
}

// === PANEL SCAD GENERATOR ===

function findEdgeBetween(id1: string, id2: string): Edge | undefined {
  return Object.values(TEST_EDGES).find(e =>
    (e.fromNode === id1 && e.toNode === id2) || (e.fromNode === id2 && e.toNode === id1)
  );
}

function getRodProfileRadius(materialId: string): number {
  const mat = TEST_MATERIALS[materialId];
  if (!mat) return 3;
  if (mat.shape === 'square') {
    return (mat.outerDimension / 2) * Math.sqrt(2);
  }
  return mat.outerDimension / 2;
}

function getConnectorLegEndRadius(nodeId: string, targetNodeId: string): number {
  const edge = findEdgeBetween(nodeId, targetNodeId);
  if (!edge) return TEST_CONNECTOR_CONFIG.baseSize / 2;

  const mat = TEST_MATERIALS[edge.materialId];
  if (!mat) return TEST_CONNECTOR_CONFIG.baseSize / 2;

  const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';

  if (isPeg) {
    return mat.outerDimension / 2;
  } else {
    const minWall = 0.5;
    const r = (mat.outerDimension / 2) * (1 + TEST_CONNECTOR_CONFIG.thickening);
    return Math.max(r, mat.outerDimension / 2 + minWall);
  }
}

function isClockWise(points: Vector2[]): boolean {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    sum += (p2.x - p1.x) * (p2.y + p1.y);
  }
  return sum > 0;
}

function generatePanelSCAD(panel: Panel): string {
  const points3D = panel.nodeIds.map(id => {
    const n = TEST_NODES[id];
    return n ? vec3FromPos(n.position) : null;
  }).filter(Boolean) as Vector3[];

  if (points3D.length < 3) return '// Error: Not enough points for panel';

  // Calculate Centroid & Normal
  const centroid = points3D.reduce((acc, p) => acc.add(p), new Vector3()).divideScalar(points3D.length);

  const v1 = points3D[1].clone().sub(points3D[0]);
  const v2 = points3D[2].clone().sub(points3D[1]);
  const normal = v1.cross(v2).normalize();

  // Create local coordinate system on the panel plane
  const up = new Vector3(0, 0, 1);
  let localX = up.cross(normal);
  if (localX.length() < 0.001) {
    localX = new Vector3(1, 0, 0);
  } else {
    localX.normalize();
  }
  const localY = normal.cross(localX).normalize();

  // Project 3D point to 2D panel coordinates
  const projectTo2D = (p: Vector3): Vector2 => {
    const local = p.clone().sub(centroid);
    const x = local.x * localX.x + local.y * localX.y + local.z * localX.z;
    const y = local.x * localY.x + local.y * localY.y + local.z * localY.z;
    return new Vector2(x, y);
  };

  // Get 2D node positions
  let points2D = panel.nodeIds.map(id => {
    const n = TEST_NODES[id];
    return { id, vec: projectTo2D(vec3FromPos(n.position)) };
  });

  // Ensure CCW winding
  const vecs = points2D.map(p => p.vec);
  if (isClockWise(vecs)) {
    points2D.reverse();
  }

  const gap = panel.offset;
  const count = points2D.length;

  // ===========================================
  // CONTOUR-BASED APPROACH (matching PanelMesh.tsx)
  // Build polygon contour with offset lines and arcs
  // ===========================================

  const contourPoints: { x: number, y: number }[] = [];
  const ARC_SEGMENTS = 8;
  const { baseSize, thickening, neckLength } = TEST_CONNECTOR_CONFIG;
  const centerRadius = baseSize / 2;

  for (let i = 0; i < count; i++) {
    const prevIdx = (i - 1 + count) % count;
    const currIdx = i;
    const nextIdx = (i + 1) % count;

    const prev = points2D[prevIdx];
    const curr = points2D[currIdx];
    const next = points2D[nextIdx];

    // Get connector leg radii
    const legRadiusToPrev = getConnectorLegEndRadius(curr.id, prev.id);
    const legRadiusToNext = getConnectorLegEndRadius(curr.id, next.id);

    // Get rod radii
    const edgeIn = findEdgeBetween(prev.id, curr.id);
    const edgeOut = findEdgeBetween(curr.id, next.id);
    const rodRadiusIn = edgeIn ? getRodProfileRadius(edgeIn.materialId) : 3;
    const rodRadiusOut = edgeOut ? getRodProfileRadius(edgeOut.materialId) : 3;

    // Use maximum for offset
    const offsetIn = Math.max(legRadiusToPrev, rodRadiusIn) + gap;
    const offsetOut = Math.max(legRadiusToNext, rodRadiusOut) + gap;

    // Exclusion zone radius at corner
    const R = Math.max(centerRadius, legRadiusToPrev, legRadiusToNext) + gap;

    // Edge direction vectors
    const vIn = curr.vec.clone().sub(prev.vec).normalize();
    const vOut = next.vec.clone().sub(curr.vec).normalize();

    // Normals (CCW 90deg: -y, x) -> Points INWARD
    const nIn = new Vector2(-vIn.y, vIn.x);
    const nOut = new Vector2(-vOut.y, vOut.x);

    // Points on offset lines
    const p1 = curr.vec.clone().add(nIn.clone().multiplyScalar(offsetIn));
    const p2 = curr.vec.clone().add(nOut.clone().multiplyScalar(offsetOut));

    // Вычисление sharpCorner (пересечение offset-линий)
    const det = vIn.x * vOut.y - vIn.y * vOut.x;
    let sharpCorner: Vector2;
    if (Math.abs(det) < 0.0001) {
      // Параллельные линии - используем среднюю точку
      sharpCorner = p1.clone().add(p2).multiplyScalar(0.5);
    } else {
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const t = (dx * vOut.y - dy * vOut.x) / det;
      sharpCorner = new Vector2(p1.x + t * vIn.x, p1.y + t * vIn.y);
    }

    // Условная логика - острый угол или дуга
    // Острый угол: если не пересекается с зоной исключения ИЛИ дуга невозможна
    const useSharpCorner = sharpCorner.distanceTo(curr.vec) > R ||
                           offsetIn >= R ||
                           offsetOut >= R;

    if (useSharpCorner) {
      // Панель максимально заполняет грань - острый угол
      contourPoints.push({ x: sharpCorner.x, y: sharpCorner.y });
    } else {
      // Дуга нужна для избежания пересечения с коннектором/стержнем
      const distBack = Math.sqrt(R * R - offsetIn * offsetIn);
      const h1 = p1.clone().sub(vIn.clone().multiplyScalar(distBack));

      const distFwd = Math.sqrt(R * R - offsetOut * offsetOut);
      const h2 = p2.clone().add(vOut.clone().multiplyScalar(distFwd));

      const ang1 = Math.atan2(h1.y - curr.vec.y, h1.x - curr.vec.x);
      let ang2 = Math.atan2(h2.y - curr.vec.y, h2.x - curr.vec.x);

      // Ensure clockwise for inner arc
      if (ang2 > ang1) ang2 -= 2 * Math.PI;

      // Generate arc points
      contourPoints.push({ x: h1.x, y: h1.y });
      for (let s = 1; s < ARC_SEGMENTS; s++) {
        const t = s / ARC_SEGMENTS;
        const ang = ang1 + t * (ang2 - ang1);
        const px = curr.vec.x + R * Math.cos(ang);
        const py = curr.vec.y + R * Math.sin(ang);
        contourPoints.push({ x: px, y: py });
      }
      contourPoints.push({ x: h2.x, y: h2.y });
    }
  }

  // Generate SCAD
  let scad = `// SKEL_CAD Panel Export: ${panel.id}\n`;
  scad += `// Thickness: ${panel.thickness}mm, Gap: ${gap}mm\n`;
  scad += `// Nodes: ${panel.nodeIds.join(', ')}\n`;
  scad += `// Contour-based method with ${contourPoints.length} points\n\n`;

  scad += `linear_extrude(height=${panel.thickness}, convexity=10)\n`;
  scad += `polygon(points=[\n`;
  contourPoints.forEach((p, i) => {
    scad += `    [${p.x.toFixed(3)}, ${p.y.toFixed(3)}]${i < contourPoints.length - 1 ? ',' : ''}\n`;
  });
  scad += `]);\n`;

  return scad;
}

// === ТЕСТЫ ===

const tests: TestResult[] = [];

function runTest(name: string, fn: () => boolean | string) {
  try {
    const result = fn();
    if (result === true) {
      tests.push({ name, passed: true, message: 'OK' });
    } else {
      tests.push({ name, passed: false, message: String(result) });
    }
  } catch (err) {
    tests.push({ name, passed: false, message: `Error: ${err}` });
  }
}

function runGeometryTests() {
  // Test 1: Edge lengths
  runTest('Edge e0 length = 100mm', () => {
    const n0 = TEST_NODES.n0.position;
    const n1 = TEST_NODES.n1.position;
    const dist = Math.sqrt((n1[0]-n0[0])**2 + (n1[1]-n0[1])**2 + (n1[2]-n0[2])**2);
    return Math.abs(dist - 100) < 0.01 || `Got ${dist.toFixed(2)}`;
  });

  // Test 2: Apex height
  runTest('Apex height = 80mm', () => {
    return TEST_NODES.apex.position[1] === 80 || `Got ${TEST_NODES.apex.position[1]}`;
  });

  // Test 3: Apex connected edges
  runTest('Apex has 4 connected edges', () => {
    const apexEdges = Object.values(TEST_EDGES).filter(
      e => e.fromNode === 'apex' || e.toNode === 'apex'
    );
    return apexEdges.length === 4 || `Got ${apexEdges.length}`;
  });

  // Test 4: Panel vertices
  runTest('Panel has 3 vertices', () => {
    return TEST_PANEL.nodeIds.length === 3 || `Got ${TEST_PANEL.nodeIds.length}`;
  });

  // Test 5: Square profile radius formula
  runTest('Square profile radius = outerDim/2 * sqrt(2)', () => {
    const mat = { outerDimension: 10, shape: 'square' } as Material;
    const expected = 5 * Math.sqrt(2);
    const actual = (mat.outerDimension / 2) * Math.sqrt(2);
    return Math.abs(actual - expected) < 0.001 || `Got ${actual.toFixed(4)}`;
  });

  // Test 6: Cut length calculation
  runTest('Cut length = distance - 2*insertionDepth', () => {
    const edge = TEST_EDGES.e0;
    const from = TEST_NODES[edge.fromNode].position;
    const to = TEST_NODES[edge.toNode].position;
    const dist = Math.sqrt((to[0]-from[0])**2 + (to[1]-from[1])**2 + (to[2]-from[2])**2);
    const mat = TEST_MATERIALS[edge.materialId];
    const cutLen = dist - mat.insertionDepth * 2;
    const expected = 100 - 8 * 2; // 84mm
    return Math.abs(cutLen - expected) < 0.01 || `Got ${cutLen.toFixed(2)}, expected ${expected}`;
  });
}

function runSCADValidationTests(connectorScad: string, panelScad: string, panelGap2Scad: string, panelGap5Scad: string) {
  // Connector tests
  runTest('Connector SCAD has module definition', () => {
    return connectorScad.includes('module ') || 'No module found';
  });

  runTest('Connector SCAD has sphere primitive', () => {
    return connectorScad.includes('sphere(') || 'No sphere found';
  });

  runTest('Connector SCAD has cylinder for legs', () => {
    return connectorScad.includes('cylinder(') || 'No cylinder found';
  });

  runTest('Connector SCAD balanced braces', () => {
    const open = (connectorScad.match(/{/g) || []).length;
    const close = (connectorScad.match(/}/g) || []).length;
    return open === close || `Open: ${open}, Close: ${close}`;
  });

  // Panel tests - contour-based approach
  runTest('Panel SCAD has polygon', () => {
    return panelScad.includes('polygon(') || 'No polygon found';
  });

  runTest('Panel SCAD has linear_extrude', () => {
    return panelScad.includes('linear_extrude(') || 'No extrusion found';
  });

  // Panel should have at least 3 points (triangle)
  runTest('Panel gap=0 has at least 3 points', () => {
    const match = panelScad.match(/Contour-based method with (\d+) points/);
    if (!match) return 'Could not find point count';
    const points = parseInt(match[1]);
    return points >= 3 || `Expected >=3 points, got ${points}`;
  });

  runTest('Panel gap=2 has at least 3 points', () => {
    const match = panelGap2Scad.match(/Contour-based method with (\d+) points/);
    if (!match) return 'Could not find point count';
    const points = parseInt(match[1]);
    return points >= 3 || `Expected >=3 points, got ${points}`;
  });

  runTest('Panel gap=5 has at least 3 points', () => {
    const match = panelGap5Scad.match(/Contour-based method with (\d+) points/);
    if (!match) return 'Could not find point count';
    const points = parseInt(match[1]);
    return points >= 3 || `Expected >=3 points, got ${points}`;
  });

  // Verify contour is single polygon (no difference/union)
  runTest('Panel gap=0 is single polygon (no boolean ops)', () => {
    return !panelScad.includes('difference()') && !panelScad.includes('union()') || 'Has boolean operations';
  });

  runTest('Panel gap=2 is single polygon (no boolean ops)', () => {
    return !panelGap2Scad.includes('difference()') && !panelGap2Scad.includes('union()') || 'Has boolean operations';
  });

  runTest('Panel gap=5 is single polygon (no boolean ops)', () => {
    return !panelGap5Scad.includes('difference()') && !panelGap5Scad.includes('union()') || 'Has boolean operations';
  });
}

function generateGeometryAnalysis(): string {
  let report = '=== SKEL_CAD Geometry Analysis ===\n\n';

  // Bounding box
  const positions = Object.values(TEST_NODES).map(n => n.position);
  const bbox = {
    min: [
      Math.min(...positions.map(p => p[0])),
      Math.min(...positions.map(p => p[1])),
      Math.min(...positions.map(p => p[2]))
    ],
    max: [
      Math.max(...positions.map(p => p[0])),
      Math.max(...positions.map(p => p[1])),
      Math.max(...positions.map(p => p[2]))
    ]
  };
  report += `Bounding Box:\n`;
  report += `  Min: [${bbox.min.join(', ')}]\n`;
  report += `  Max: [${bbox.max.join(', ')}]\n`;
  report += `  Size: [${bbox.max[0]-bbox.min[0]}, ${bbox.max[1]-bbox.min[1]}, ${bbox.max[2]-bbox.min[2]}]\n\n`;

  // Edge lengths
  report += `Edge Lengths:\n`;
  Object.values(TEST_EDGES).forEach(edge => {
    const from = TEST_NODES[edge.fromNode].position;
    const to = TEST_NODES[edge.toNode].position;
    const dist = Math.sqrt((to[0]-from[0])**2 + (to[1]-from[1])**2 + (to[2]-from[2])**2);
    const mat = TEST_MATERIALS[edge.materialId];
    const cutLen = dist - mat.insertionDepth * 2;
    report += `  ${edge.id}: ${dist.toFixed(1)}mm (cut: ${cutLen.toFixed(1)}mm) [${mat.name}]\n`;
  });

  // Panel analysis
  report += `\nPanel Analysis:\n`;
  const p1 = TEST_NODES[TEST_PANEL.nodeIds[0]].position;
  const p2 = TEST_NODES[TEST_PANEL.nodeIds[1]].position;
  const p3 = TEST_NODES[TEST_PANEL.nodeIds[2]].position;
  const v1 = [p2[0]-p1[0], p2[1]-p1[1], p2[2]-p1[2]];
  const v2 = [p3[0]-p1[0], p3[1]-p1[1], p3[2]-p1[2]];
  const cross = [
    v1[1]*v2[2] - v1[2]*v2[1],
    v1[2]*v2[0] - v1[0]*v2[2],
    v1[0]*v2[1] - v1[1]*v2[0]
  ];
  const area = 0.5 * Math.sqrt(cross[0]**2 + cross[1]**2 + cross[2]**2);
  report += `  Triangle area: ${area.toFixed(1)} mm^2\n`;
  report += `  Thickness: ${TEST_PANEL.thickness}mm\n`;
  report += `  Gap (offset): ${TEST_PANEL.offset}mm\n`;

  // Connector config
  report += `\nConnector Config:\n`;
  report += `  Base size: ${TEST_CONNECTOR_CONFIG.baseSize}mm\n`;
  report += `  Taper: ${TEST_CONNECTOR_CONFIG.taper}\n`;
  report += `  Thickening: ${TEST_CONNECTOR_CONFIG.thickening}\n`;
  report += `  Neck length: ${TEST_CONNECTOR_CONFIG.neckLength}mm\n`;

  // Material summary
  report += `\nMaterials:\n`;
  Object.values(TEST_MATERIALS).forEach(mat => {
    report += `  ${mat.name}: ${mat.shape} ${mat.form}, OD=${mat.outerDimension}mm, ID=${mat.innerDiameter}mm, ${mat.connectionType}\n`;
  });

  return report;
}

// === MAIN ===

async function main() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const outputDir = path.join(__dirname, '..', 'dev-output');

  // Create output directory
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('🔧 SKEL_CAD Developer Test\n');

  // 1. Generate connector SCAD
  const connectorScad = generateConnectorSCAD('apex');
  fs.writeFileSync(path.join(outputDir, 'connector_apex.scad'), connectorScad);
  console.log('✅ connector_apex.scad');

  // 2. Generate panel SCAD (gap=0)
  const panelScad = generatePanelSCAD(TEST_PANEL);
  fs.writeFileSync(path.join(outputDir, 'panel_triangle_gap0.scad'), panelScad);
  console.log('✅ panel_triangle_gap0.scad');

  // 3. Generate panel SCAD (gap=2)
  const panelGap2Scad = generatePanelSCAD(TEST_PANEL_GAP2);
  fs.writeFileSync(path.join(outputDir, 'panel_triangle_gap2.scad'), panelGap2Scad);
  console.log('✅ panel_triangle_gap2.scad');

  // 4. Generate panel SCAD (gap=5)
  const panelGap5Scad = generatePanelSCAD(TEST_PANEL_GAP5);
  fs.writeFileSync(path.join(outputDir, 'panel_triangle_gap5.scad'), panelGap5Scad);
  console.log('✅ panel_triangle_gap5.scad');

  // 5. Generate geometry analysis
  const analysis = generateGeometryAnalysis();
  fs.writeFileSync(path.join(outputDir, 'geometry_analysis.txt'), analysis);
  console.log('✅ geometry_analysis.txt');

  // 6. Run tests
  runGeometryTests();
  runSCADValidationTests(connectorScad, panelScad, panelGap2Scad, panelGap5Scad);

  // 7. Generate test report
  const report = {
    timestamp: new Date().toISOString(),
    tests: tests,
    summary: {
      total: tests.length,
      passed: tests.filter(t => t.passed).length,
      failed: tests.filter(t => !t.passed).length
    },
    testData: {
      nodes: Object.keys(TEST_NODES).length,
      edges: Object.keys(TEST_EDGES).length,
      materials: Object.keys(TEST_MATERIALS).length
    }
  };

  fs.writeFileSync(
    path.join(outputDir, 'test_report.json'),
    JSON.stringify(report, null, 2)
  );
  console.log('✅ test_report.json');

  // 8. Print results
  console.log('\n📊 Test Results:');
  tests.forEach(t => {
    console.log(`  ${t.passed ? '✅' : '❌'} ${t.name}: ${t.message}`);
  });
  console.log(`\n📈 Total: ${report.summary.passed}/${report.summary.total} passed`);

  if (report.summary.failed > 0) {
    console.log('\n⚠️  Some tests failed!');
    process.exit(1);
  } else {
    console.log('\n✨ All tests passed!');
  }
}

main().catch(console.error);
