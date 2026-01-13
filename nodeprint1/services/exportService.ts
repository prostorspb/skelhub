
import { GraphState, Node, Edge, Material, ConnectorType, ConnectorConfig, Panel } from '../types';
import * as THREE from 'three';
import JSZip from 'jszip';

// ... (Keep existing helper functions: getClusters, isEdgeInternal, generateBOM, getProfileCode, getRotationMatrixString, getClusterCode, generateOpenSCAD, generateSingleNodeSCAD, generateCondensedSCAD, generateZipBundle)

// Helper: Identify Clusters based on edge length
const getClusters = (nodes: Record<string, Node>, edges: Record<string, Edge>, materials: Record<string, Material>): string[][] => {
  const uf = new Map<string, string>();
  const allNodeIds = Object.keys(nodes);
  allNodeIds.forEach(id => uf.set(id, id));

  const getNodeParent = (id: string): string => {
    if (uf.get(id) !== id) uf.set(id, getNodeParent(uf.get(id)!));
    return uf.get(id)!;
  };

  const union = (id1: string, id2: string) => {
    const root1 = getNodeParent(id1);
    const root2 = getNodeParent(id2);
    if (root1 !== root2) uf.set(root1, root2);
  };

  Object.values(edges).forEach(edge => {
    const mat = materials[edge.materialId];
    if (!mat) return;
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];
    if (!n1 || !n2) return;
    const p1 = new THREE.Vector3(...n1.position), p2 = new THREE.Vector3(...n2.position);
    const dist = p1.distanceTo(p2);
    const threshold = Math.max(mat.outerDimension * 2.5, 20.0);
    if (dist < threshold) union(edge.fromNode, edge.toNode);
  });

  const groups: Record<string, string[]> = {};
  allNodeIds.forEach(nodeId => {
    const root = getNodeParent(nodeId);
    if (!groups[root]) groups[root] = [];
    groups[root].push(nodeId);
  });
  return Object.values(groups);
};

const isEdgeInternal = (edge: Edge, clusters: string[][]): boolean => {
    for (const cluster of clusters) {
        if (cluster.includes(edge.fromNode) && cluster.includes(edge.toNode)) return true;
    }
    return false;
};

export const generateBOM = (state: GraphState): string => {
  const { nodes, edges, materials } = state;
  const clusters = getClusters(nodes, edges, materials);
  let csv = "Material,Quantity,Cut Length (mm),Total Required (mm)\n";
  const materialGroups: Record<string, number[]> = {};
  Object.values(edges).forEach(edge => {
    if (isEdgeInternal(edge, clusters)) return;
    const from = nodes[edge.fromNode], to = nodes[edge.toNode], material = materials[edge.materialId];
    if (!from || !to || !material) return;
    const dist = Math.sqrt((to.position[0]-from.position[0])**2 + (to.position[1]-from.position[1])**2 + (to.position[2]-from.position[2])**2);
    const cutLength = Math.max(0, dist - (material.insertionDepth * 2));
    if (!materialGroups[material.name]) materialGroups[material.name] = [];
    materialGroups[material.name].push(Math.round(cutLength * 10) / 10);
  });
  Object.entries(materialGroups).forEach(([name, lengths]) => {
    const uniqueLengths: Record<number, number> = {};
    lengths.forEach(l => { uniqueLengths[l] = (uniqueLengths[l] || 0) + 1; });
    Object.entries(uniqueLengths).forEach(([len, qty]) => {
      csv += `${name},${qty},${len},${(Number(len)*qty).toFixed(1)}\n`;
    });
  });
  return csv;
};

const getProfileCode = (material: Material, mode: 'hole' | 'peg', tolerance: number, height: number, withChamfer: boolean = false): string => {
    let dim = mode === 'hole' ? material.outerDimension + tolerance : material.innerDiameter - tolerance;
    if (dim <= 0) dim = 1;
    const chamferSize = 1.0;
    let shapeCode = "";
    if (material.shape === 'round') {
        if (withChamfer && mode === 'peg') {
            shapeCode = `union() { cylinder(h=${height - chamferSize}, d=${dim}, $fn=32); translate([0,0,${height - chamferSize}]) cylinder(h=${chamferSize}, d1=${dim}, d2=${dim - chamferSize*2}, $fn=32); }`;
        } else shapeCode = `cylinder(h=${height}, d=${dim}, $fn=32)`;
    } else if (material.shape === 'square') {
        shapeCode = `translate([0,0,${height/2}]) cube([${dim}, ${dim}, ${height}], center=true)`;
    } else if (material.shape === 'polygon') {
        shapeCode = `cylinder(h=${height}, d=${dim}, $fn=${material.sides || 6})`;
    } else shapeCode = `cylinder(h=${height}, d=${dim})`;
    if (withChamfer && mode === 'hole') shapeCode = `union() { ${shapeCode}; cylinder(h=${chamferSize}, d1=${dim + chamferSize*2}, d2=${dim}, $fn=32); }`;
    return `${shapeCode};`;
};

const getRotationMatrixString = (origin: THREE.Vector3, target: THREE.Vector3): string => {
    const up = new THREE.Vector3(0, 0, 1), direction = new THREE.Vector3().subVectors(target, origin).normalize();
    if (direction.lengthSq() === 0) return `[ [1,0,0,0], [0,1,0,0], [0,0,1,0], [0,0,0,1] ]`;
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, direction);
    const matrix = new THREE.Matrix4().makeRotationFromQuaternion(quaternion), e = matrix.elements;
    return `[ [${e[0]}, ${e[4]}, ${e[8]}, 0], [${e[1]}, ${e[5]}, ${e[9]}, 0], [${e[2]}, ${e[6]}, ${e[10]}, 0], [0, 0, 0, 1] ]`;
};

const getClusterCode = (clusterNodeIds: string[], targetPosition: THREE.Vector3, edges: Record<string, Edge>, nodes: Record<string, Node>, materials: Record<string, Material>, type: ConnectorType, tolerance: number, config: ConnectorConfig): string => {
    const clusterCentroid = new THREE.Vector3();
    const clusterNodes = clusterNodeIds.map(id => nodes[id]);
    clusterNodes.forEach(n => clusterCentroid.add(new THREE.Vector3(...n.position)));
    clusterCentroid.divideScalar(clusterNodes.length);
    const cleanId = clusterNodeIds[0].replace(/-/g, '_'), isSuperConnector = clusterNodeIds.length > 1;
    let code = `module cluster_${cleanId}() {\n`;
    const { baseSize, thickening, taper, neckLength = 15 } = config, startOffset = baseSize / 2;
    code += `  difference() {\n    union() {\n`;
    
    if (isSuperConnector) {
        code += `      hull() {\n`;
        clusterNodes.forEach(node => {
             const relPos = new THREE.Vector3(...node.position).sub(clusterCentroid);
             code += `        translate([${relPos.x}, ${relPos.y}, ${relPos.z}]) sphere(d=${baseSize}, $fn=32);\n`;
        });
        code += `      }\n`;
    } else {
        const node = clusterNodes[0];
        if (node.customScad) {
            code += `      // AI CUSTOM DESIGN START\n${node.customScad}\n      // AI CUSTOM DESIGN END\n`;
        } else {
            if (config.primitiveShape === 'cube') code += `      cube([${baseSize}, ${baseSize}, ${baseSize}], center=true);\n`;
            else if (config.primitiveShape === 'polygon') code += `      cylinder(h=${baseSize}, d=${baseSize}, center=true, $fn=6);\n`;
            else code += `      sphere(d=${baseSize}, $fn=32);\n`;
        }
    }

    clusterNodes.forEach(node => {
        const nodeVec = new THREE.Vector3(...node.position), relNodePos = nodeVec.clone().sub(clusterCentroid);
        Object.values(edges).filter(e => e.fromNode === node.id || e.toNode === node.id).forEach(edge => {
            const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
            if (clusterNodeIds.includes(otherId)) return;
            const mat = materials[edge.materialId]; if (!mat) return;
            const otherVec = new THREE.Vector3(...nodes[otherId].position), dist = nodeVec.distanceTo(otherVec), isPeg = mat.connectionType === 'peg' && mat.form === 'tube';
            const gripLen = Math.max(mat.insertionDepth, mat.outerDimension), maxAllowedNeck = Math.max(0, (dist / 2) - startOffset - (isPeg ? 0 : gripLen)), effNeck = Math.min(neckLength, maxAllowedNeck);
            const matrix = getRotationMatrixString(nodeVec, otherVec);
            if (!isPeg && (type === 'simple' || type === 'bionic')) {
                const totalArmLen = startOffset + effNeck + gripLen;
                code += `      translate([${relNodePos.x}, ${relNodePos.y}, ${relNodePos.z}]) multmatrix(m=${matrix}) cylinder(h=${totalArmLen}, d1=${baseSize * (1-taper*0.5)}, d2=${mat.outerDimension*(1+thickening)}, $fn=32);\n`;
            }
            if (isPeg) {
                const legLen = startOffset + effNeck;
                code += `      translate([${relNodePos.x}, ${relNodePos.y}, ${relNodePos.z}]) multmatrix(m=${matrix}) {\n`;
                if (type === 'simple') code += `        cylinder(h=${legLen}, d1=${baseSize * (1-taper*0.5)}, d2=${mat.outerDimension}, $fn=32);\n        translate([0, 0, ${legLen}]) ${getProfileCode(mat, 'peg', tolerance, mat.insertionDepth, true)}\n`;
                else code += `        translate([0, 0, ${startOffset - 2}]) cylinder(h=${effNeck + 3}, d=${mat.outerDimension}, $fn=32);\n        translate([0, 0, ${startOffset + effNeck + 1}]) ${getProfileCode(mat, 'peg', tolerance, mat.insertionDepth, true)}\n`;
                code += `      }\n`;
            }
        });
    });
    code += `    }\n`;

    clusterNodes.forEach(node => {
        const nodeVec = new THREE.Vector3(...node.position), relNodePos = nodeVec.clone().sub(clusterCentroid);
        Object.values(edges).filter(e => e.fromNode === node.id || e.toNode === node.id).forEach(edge => {
            const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
            if (clusterNodeIds.includes(otherId)) return;
            const mat = materials[edge.materialId]; if (!mat) return;
            const otherVec = new THREE.Vector3(...nodes[otherId].position), isPeg = mat.connectionType === 'peg' && mat.form === 'tube';
            if (!isPeg) {
                const dist = nodeVec.distanceTo(otherVec), gripLen = Math.max(mat.insertionDepth, mat.outerDimension), maxAllowedNeck = Math.max(0, (dist / 2) - startOffset - gripLen), effNeck = Math.min(neckLength, maxAllowedNeck);
                const totalArmLen = startOffset + effNeck + gripLen, matrix = getRotationMatrixString(nodeVec, otherVec), holeDepth = mat.insertionDepth, holeStart = totalArmLen - holeDepth;
                code += `    translate([${relNodePos.x}, ${relNodePos.y}, ${relNodePos.z}]) multmatrix(m=${matrix}) union() { translate([0,0,${holeStart}]) ${getProfileCode(mat, 'hole', tolerance, holeDepth + 1, false)} translate([0,0,${totalArmLen}]) cylinder(h=1.5, d1=${mat.outerDimension + tolerance}, d2=${mat.outerDimension + tolerance + 3}, $fn=32); }\n`;
            }
        });
    });
    code += `  }\n}\n`;
    code += `translate([${targetPosition.x}, ${targetPosition.y}, ${targetPosition.z}]) cluster_${cleanId}();\n\n`;
    return code;
};

export const generateOpenSCAD = (state: GraphState): string => {
  const { nodes, edges, materials, defaultConnectorType, tolerance, connectorConfig } = state;
  const clusters = getClusters(nodes, edges, materials);
  let scad = "// SKEL_CAD OpenSCAD Script\n";
  clusters.forEach(clusterIds => {
      const centroid = new THREE.Vector3();
      clusterIds.forEach(id => centroid.add(new THREE.Vector3(...nodes[id].position)));
      centroid.divideScalar(clusterIds.length);
      scad += getClusterCode(clusterIds, centroid, edges, nodes, materials, defaultConnectorType, tolerance, connectorConfig);
  });
  return scad;
};

export const generateSingleNodeSCAD = (state: GraphState, nodeId: string): string => {
    const { nodes, edges, materials, defaultConnectorType, tolerance, connectorConfig } = state;
    if (!nodes[nodeId]) return "";
    const clusters = getClusters(nodes, edges, materials);
    const cluster = clusters.find(c => c.includes(nodeId));
    if (!cluster) return "";
    let scad = `// SKEL_CAD Node Export: ${nodeId}\n`;
    scad += getClusterCode(cluster, new THREE.Vector3(0,0,0), edges, nodes, materials, defaultConnectorType, tolerance, connectorConfig);
    return scad;
};

export const generateCondensedSCAD = (state: GraphState, nodeIds: string[]): string => {
    const { nodes, edges, materials, defaultConnectorType, tolerance, connectorConfig } = state;
    const clusters = getClusters(nodes, edges, materials), activeClusters = clusters.filter(c => c.some(id => nodeIds.includes(id)));
    if (activeClusters.length === 0) return "";
    const globalCentroid = new THREE.Vector3();
    activeClusters.forEach(cluster => {
        const cCentroid = new THREE.Vector3();
        cluster.forEach(id => cCentroid.add(new THREE.Vector3(...nodes[id].position)));
        cCentroid.divideScalar(cluster.length);
        globalCentroid.add(cCentroid);
    });
    globalCentroid.divideScalar(activeClusters.length);
    let scad = "// SKEL_CAD Condensed Assembly\n";
    activeClusters.forEach(cluster => {
        const cCentroid = new THREE.Vector3();
        cluster.forEach(id => cCentroid.add(new THREE.Vector3(...nodes[id].position)));
        cCentroid.divideScalar(cluster.length);
        const offset = new THREE.Vector3().subVectors(cCentroid, globalCentroid).multiplyScalar(0.5);
        scad += getClusterCode(cluster, offset, edges, nodes, materials, defaultConnectorType, tolerance, connectorConfig);
    });
    return scad;
};

export const generateZipBundle = async (state: GraphState, nodeIds: string[]) => {
    const zip = new JSZip();
    const { nodes, edges, materials } = state;
    const clusters = getClusters(nodes, edges, materials), clustersToExport = clusters.filter(c => c.some(id => nodeIds.includes(id)));
    clustersToExport.forEach((cluster, index) => {
         const scad = getClusterCode(cluster, new THREE.Vector3(0,0,0), edges, nodes, materials, state.defaultConnectorType, state.tolerance, state.connectorConfig);
         const name = cluster.length > 1 ? `super_connector_${index+1}` : `connector_${cluster[0].substring(0,6)}`;
         zip.file(`${name}.scad`, scad);
    });
    const content = await zip.generateAsync({ type: "blob" }), url = URL.createObjectURL(content);
    const a = document.createElement('a'); a.href = url; a.download = `skel_batch_${new Date().getTime()}.zip`; a.click(); URL.revokeObjectURL(url);
};

// --- PANEL EXPORT ---
// Helper functions for panel contour calculation (matching PanelMesh.tsx algorithm)
const findEdgeBetween = (id1: string, id2: string, edges: Record<string, Edge>): Edge | undefined => {
    return Object.values(edges).find(e =>
        (e.fromNode === id1 && e.toNode === id2) || (e.fromNode === id2 && e.toNode === id1)
    );
};

const getRodProfileRadius = (materialId: string, materials: Record<string, Material>): number => {
    const mat = materials[materialId];
    if (!mat) return 3;
    if (mat.shape === 'square') {
        return (mat.outerDimension / 2) * Math.sqrt(2);
    }
    return mat.outerDimension / 2;
};

const getConnectorLegEndRadius = (nodeId: string, targetNodeId: string, edges: Record<string, Edge>, materials: Record<string, Material>, connectorConfig: ConnectorConfig): number => {
    const edge = findEdgeBetween(nodeId, targetNodeId, edges);
    if (!edge) return connectorConfig.baseSize / 2;

    const mat = materials[edge.materialId];
    if (!mat) return connectorConfig.baseSize / 2;

    const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';

    if (isPeg) {
        return mat.outerDimension / 2;
    } else {
        const minWall = 0.5;
        const r = (mat.outerDimension / 2) * (1 + connectorConfig.thickening);
        return Math.max(r, mat.outerDimension / 2 + minWall);
    }
};

export const generatePanelSCAD = (panel: Panel, state: GraphState): string => {
    const { nodes, edges, materials, connectorConfig } = state;

    const points3D = panel.nodeIds.map(id => {
        const n = nodes[id];
        return n ? new THREE.Vector3(...n.position) : null;
    }).filter(Boolean) as THREE.Vector3[];

    if (points3D.length < 3) return "// Error: Not enough points for panel";

    // 1. Calculate Centroid & Normal
    const centroid = new THREE.Vector3();
    points3D.forEach(p => centroid.add(p));
    centroid.divideScalar(points3D.length);

    const v1 = new THREE.Vector3().subVectors(points3D[1], points3D[0]);
    const v2 = new THREE.Vector3().subVectors(points3D[2], points3D[1]);
    const normal = new THREE.Vector3().crossVectors(v1, v2).normalize();

    // Create local coordinate system on the panel plane
    const up = new THREE.Vector3(0, 0, 1);
    let localX = new THREE.Vector3().crossVectors(up, normal);
    if (localX.length() < 0.001) {
        localX = new THREE.Vector3(1, 0, 0);
    } else {
        localX.normalize();
    }
    const localY = new THREE.Vector3().crossVectors(normal, localX).normalize();

    // Project 3D point to 2D panel coordinates
    const projectTo2D = (p: THREE.Vector3): THREE.Vector2 => {
        const local = p.clone().sub(centroid);
        const x = local.dot(localX);
        const y = local.dot(localY);
        return new THREE.Vector2(x, y);
    };

    // 2. Project to 2D with node IDs
    let points2D = panel.nodeIds.map(id => {
        const n = nodes[id];
        return { id, vec: projectTo2D(new THREE.Vector3(...n.position)) };
    });

    // 3. Ensure CCW winding
    const vecs = points2D.map(p => p.vec);
    if (THREE.ShapeUtils.isClockWise(vecs)) {
        points2D.reverse();
    }

    const gap = panel.offset;
    const count = points2D.length;

    // ===========================================
    // PURE CONTOUR APPROACH - NO BOOLEAN OPERATIONS
    // Build a single polygon that:
    // 1. Has arcs at corners for connector clearance
    // 2. Has insets along edges for rod clearance
    // ===========================================

    const contourPoints: { x: number, y: number }[] = [];
    const ARC_SEGMENTS = 12;
    const centerRadius = connectorConfig.baseSize / 2;

    for (let i = 0; i < count; i++) {
        const prevIdx = (i - 1 + count) % count;
        const currIdx = i;
        const nextIdx = (i + 1) % count;

        const prev = points2D[prevIdx];
        const curr = points2D[currIdx];
        const next = points2D[nextIdx];

        // Get connector leg radii
        const legRadiusToPrev = getConnectorLegEndRadius(curr.id, prev.id, edges, materials, connectorConfig);
        const legRadiusToNext = getConnectorLegEndRadius(curr.id, next.id, edges, materials, connectorConfig);

        // Get rod radii for edges
        const edgeIn = findEdgeBetween(prev.id, curr.id, edges);
        const edgeOut = findEdgeBetween(curr.id, next.id, edges);
        const rodRadiusIn = edgeIn ? getRodProfileRadius(edgeIn.materialId, materials) : 3;
        const rodRadiusOut = edgeOut ? getRodProfileRadius(edgeOut.materialId, materials) : 3;

        // ИСПРАВЛЕНИЕ 1: использовать max(legRadius, rodRadius) для offset
        const offsetIn = Math.max(legRadiusToPrev, rodRadiusIn) + gap;
        const offsetOut = Math.max(legRadiusToNext, rodRadiusOut) + gap;

        // Exclusion zone radius at corner (for connector body)
        const R = Math.max(centerRadius, legRadiusToPrev, legRadiusToNext) + gap;

        // Edge direction vectors
        const vIn = new THREE.Vector2().subVectors(curr.vec, prev.vec).normalize();
        const vOut = new THREE.Vector2().subVectors(next.vec, curr.vec).normalize();

        // Normals (CCW 90deg: -y, x) -> Points INWARD
        const nIn = new THREE.Vector2(-vIn.y, vIn.x);
        const nOut = new THREE.Vector2(-vOut.y, vOut.x);

        // Points on offset lines
        const p1 = curr.vec.clone().add(nIn.clone().multiplyScalar(offsetIn));
        const p2 = curr.vec.clone().add(nOut.clone().multiplyScalar(offsetOut));

        // ИСПРАВЛЕНИЕ 2: вычисление sharpCorner (пересечение offset-линий)
        const det = vIn.x * vOut.y - vIn.y * vOut.x;
        let sharpCorner: THREE.Vector2;
        if (Math.abs(det) < 0.0001) {
            // Параллельные линии - используем среднюю точку
            sharpCorner = p1.clone().add(p2).multiplyScalar(0.5);
        } else {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const t = (dx * vOut.y - dy * vOut.x) / det;
            sharpCorner = new THREE.Vector2(p1.x + t * vIn.x, p1.y + t * vIn.y);
        }

        // ИСПРАВЛЕНИЕ 3: условная логика - острый угол или дуга
        // Острый угол: если не пересекается с зоной исключения ИЛИ дуга невозможна
        const useSharpCorner = sharpCorner.distanceTo(curr.vec) > R ||
                               offsetIn >= R ||
                               offsetOut >= R;

        if (useSharpCorner) {
            // Панель максимально заполняет грань - острый угол
            contourPoints.push({ x: sharpCorner.x, y: sharpCorner.y });
        } else {
            // Дуга нужна для избежания пересечения с коннектором/стержнем
            // Безопасно вычислять sqrt, т.к. offset < R
            const arcStartDist = Math.sqrt(R * R - offsetIn * offsetIn);
            const h1 = p1.clone().sub(vIn.clone().multiplyScalar(arcStartDist));

            const arcEndDist = Math.sqrt(R * R - offsetOut * offsetOut);
            const h2 = p2.clone().add(vOut.clone().multiplyScalar(arcEndDist));

            // Angles for arc
            const ang1 = Math.atan2(h1.y - curr.vec.y, h1.x - curr.vec.x);
            let ang2 = Math.atan2(h2.y - curr.vec.y, h2.x - curr.vec.x);

            // Ensure clockwise for inner arc (going from h1 to h2)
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

    // Generate SCAD - single polygon, no boolean operations
    let scad = `// SKEL_CAD Panel Export: ${panel.id}\n`;
    scad += `// Thickness: ${panel.thickness}mm, Gap: ${gap}mm\n`;
    scad += `// Nodes: ${panel.nodeIds.join(', ')}\n`;
    scad += `// Pure contour method - single polygon with arcs and edge offsets\n\n`;

    scad += `linear_extrude(height=${panel.thickness}, convexity=10)\n`;
    scad += `polygon(points=[\n`;
    contourPoints.forEach((p, i) => {
        scad += `    [${p.x.toFixed(3)}, ${p.y.toFixed(3)}]${i < contourPoints.length - 1 ? ',' : ''}\n`;
    });
    scad += `]);\n`;

    return scad;
};

export const downloadFile = (content: string, filename: string, type: string) => {
  const blob = new Blob([content], { type }), url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
};
