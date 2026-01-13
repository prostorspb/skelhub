
import * as THREE from 'three';
import { Node, Vector3Tuple } from '../types';
import { v4 as uuidv4 } from 'uuid';

// Helper: Parse Binary STL
const parseBinarySTL = (buffer: ArrayBuffer): Float32Array => {
    const dataView = new DataView(buffer);
    const triangleCount = dataView.getUint32(80, true);
    const vertices = new Float32Array(triangleCount * 9);
    let offset = 84;
    
    for (let i = 0; i < triangleCount; i++) {
        offset += 12; // Skip Normal
        for (let v = 0; v < 9; v++) {
            vertices[i * 9 + v] = dataView.getFloat32(offset, true);
            offset += 4;
        }
        offset += 2; // Skip Attribute
    }
    return vertices;
};

// Helper: Parse ASCII STL (Simple implementation)
const parseAsciiSTL = (text: string): Float32Array => {
    const vertices: number[] = [];
    const lines = text.split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('vertex')) {
            const parts = trimmed.split(/\s+/);
            vertices.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
        }
    }
    return new Float32Array(vertices);
};

// Helper: Write a single triangle to DataView
const writeTriangle = (view: DataView, offset: number, v1: THREE.Vector3, v2: THREE.Vector3, v3: THREE.Vector3) => {
    const u = new THREE.Vector3().subVectors(v2, v1);
    const v = new THREE.Vector3().subVectors(v3, v1);
    const normal = new THREE.Vector3().crossVectors(u, v).normalize();

    view.setFloat32(offset, normal.x, true);
    view.setFloat32(offset + 4, normal.y, true);
    view.setFloat32(offset + 8, normal.z, true);
    
    view.setFloat32(offset + 12, v1.x, true);
    view.setFloat32(offset + 16, v1.y, true);
    view.setFloat32(offset + 20, v1.z, true);
    
    view.setFloat32(offset + 24, v2.x, true);
    view.setFloat32(offset + 28, v2.y, true);
    view.setFloat32(offset + 32, v2.z, true);
    
    view.setFloat32(offset + 36, v3.x, true);
    view.setFloat32(offset + 40, v3.y, true);
    view.setFloat32(offset + 44, v3.z, true);
    
    view.setUint16(offset + 48, 0, true);
    return offset + 50;
};

// Generator: Create a "Cluster Star" Test File
// Creates 3 central nodes close to each other (10mm spacing) to test Super Connectors
export const generateTestSTLFile = (): File => {
    const tubeRadius = 2;
    const radialSegments = 6;
    
    // Define the graph structure for the test model
    // Center cluster: 3 nodes spaced 10mm apart (should form a Super Connector if threshold > 10)
    const nodes = [
        new THREE.Vector3(0, 0, 0),       // Center 1
        new THREE.Vector3(10, 0, 0),      // Center 2 (10mm away)
        new THREE.Vector3(5, 8.66, 0),    // Center 3 (Triangle formation)
        new THREE.Vector3(-50, -20, 20),  // Arm 1
        new THREE.Vector3(60, -20, 20),   // Arm 2
        new THREE.Vector3(5, 60, 20)      // Arm 3
    ];
    
    const edges = [
        [0, 1], [1, 2], [2, 0], // Inner Cluster Triangle
        [0, 3], // Arm from Center 1
        [1, 4], // Arm from Center 2
        [2, 5]  // Arm from Center 3
    ];

    // Estimate triangle count: 2 triangles per segment face * segments * edges
    const estimatedTriangles = edges.length * radialSegments * 2;
    const bufferSize = 84 + estimatedTriangles * 50;
    const buffer = new ArrayBuffer(bufferSize);
    const view = new DataView(buffer);
    
    let offset = 84;
    let triangleCount = 0;

    edges.forEach(([idxA, idxB]) => {
        const start = nodes[idxA];
        const end = nodes[idxB];
        
        // Generate a simple tube geometry for each edge
        const axis = new THREE.Vector3().subVectors(end, start);
        const length = axis.length();
        const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
        
        for (let i = 0; i < radialSegments; i++) {
            const angle1 = (i / radialSegments) * Math.PI * 2;
            const angle2 = ((i + 1) / radialSegments) * Math.PI * 2;
            
            // Base vertices (local)
            const p1 = new THREE.Vector3(Math.cos(angle1) * tubeRadius, 0, Math.sin(angle1) * tubeRadius);
            const p2 = new THREE.Vector3(Math.cos(angle2) * tubeRadius, 0, Math.sin(angle2) * tubeRadius);
            const p3 = new THREE.Vector3(Math.cos(angle1) * tubeRadius, length, Math.sin(angle1) * tubeRadius);
            const p4 = new THREE.Vector3(Math.cos(angle2) * tubeRadius, length, Math.sin(angle2) * tubeRadius);
            
            // Apply rotation and translation
            [p1, p2, p3, p4].forEach(p => p.applyQuaternion(orientation).add(start));
            
            offset = writeTriangle(view, offset, p1, p2, p3);
            offset = writeTriangle(view, offset, p2, p4, p3);
            triangleCount += 2;
        }
    });

    view.setUint32(80, triangleCount, true);

    return new File([buffer], "super_connector_test.stl", { type: "model/stl" });
};

// Simplify graph by merging close nodes
const simplifyGraph = (
    nodes: Node[], 
    edges: { fromNode: string, toNode: string }[], 
    mergeDistance: number
): { nodes: Node[], edges: { fromNode: string, toNode: string }[] } => {
    
    let currentNodes = [...nodes];
    let currentEdges = [...edges];
    let changed = true;
    
    while (changed) {
        changed = false;
        const nodeMap = new Map<string, Node>();
        currentNodes.forEach(n => nodeMap.set(n.id, n));

        let minD = Infinity;
        let mergePair: [string, string] | null = null;

        for (const edge of currentEdges) {
            const n1 = nodeMap.get(edge.fromNode);
            const n2 = nodeMap.get(edge.toNode);
            if (n1 && n2) {
                const d = new THREE.Vector3(...n1.position).distanceTo(new THREE.Vector3(...n2.position));
                if (d < minD && d < mergeDistance) {
                    minD = d;
                    mergePair = [edge.fromNode, edge.toNode];
                }
            }
        }

        if (mergePair) {
            const [idA, idB] = mergePair;
            const nA = nodeMap.get(idA)!;
            const nB = nodeMap.get(idB)!;

            const newPos = new THREE.Vector3()
                .addVectors(new THREE.Vector3(...nA.position), new THREE.Vector3(...nB.position))
                .multiplyScalar(0.5);
            
            const newNodeId = uuidv4();
            const newNode: Node = { id: newNodeId, position: newPos.toArray() as Vector3Tuple };

            currentNodes = currentNodes.filter(n => n.id !== idA && n.id !== idB);
            currentNodes.push(newNode);

            const newEdges: { fromNode: string, toNode: string }[] = [];
            currentEdges.forEach(e => {
                const connectsA = e.fromNode === idA || e.toNode === idA;
                const connectsB = e.fromNode === idB || e.toNode === idB;

                if (connectsA && connectsB) return;

                if (connectsA || connectsB) {
                    newEdges.push({
                        fromNode: (e.fromNode === idA || e.fromNode === idB) ? newNodeId : e.fromNode,
                        toNode: (e.toNode === idA || e.toNode === idB) ? newNodeId : e.toNode
                    });
                } else {
                    newEdges.push(e);
                }
            });
            
            const uniqueEdges = new Map<string, { fromNode: string, toNode: string }>();
            newEdges.forEach(e => {
                if (e.fromNode !== e.toNode) {
                    const key = e.fromNode < e.toNode ? `${e.fromNode}|${e.toNode}` : `${e.toNode}|${e.fromNode}`;
                    uniqueEdges.set(key, e);
                }
            });

            currentEdges = Array.from(uniqueEdges.values());
            changed = true;
        }
    }

    return { nodes: currentNodes, edges: currentEdges };
};

export const processSTLFile = async (file: File, angleThresholdDeg: number = 25): Promise<{ nodes: Node[], edges: { fromNode: string, toNode: string }[] }> => {
    const buffer = await file.arrayBuffer();
    
    let positions: Float32Array;
    if (buffer.byteLength < 84) throw new Error("File too small");

    const headerView = new DataView(buffer.slice(0, 84));
    const triangleCount = headerView.getUint32(80, true);
    const expectedSize = 84 + triangleCount * 50;

    if (Math.abs(expectedSize - buffer.byteLength) < 100) {
        positions = parseBinarySTL(buffer);
    } else {
        const text = new TextDecoder().decode(buffer);
        positions = parseAsciiSTL(text);
    }
    
    // Low tolerance for initial vertex merging to keep structure
    const MERGE_TOLERANCE = 0.1;
    const NORMAL_DOT_THRESHOLD = Math.cos(angleThresholdDeg * Math.PI / 180);

    const nodesMap = new Map<string, string>();
    const nodesList: Node[] = [];
    
    const getKey = (x: number, y: number, z: number) => {
        const p = 1 / MERGE_TOLERANCE;
        return `${Math.round(x * p)},${Math.round(y * p)},${Math.round(z * p)}`;
    };

    const getOrCreateNode = (x: number, y: number, z: number): string => {
        const key = getKey(x, y, z);
        if (nodesMap.has(key)) return nodesMap.get(key)!;
        const id = uuidv4();
        nodesMap.set(key, id);
        nodesList.push({ id, position: [x, y, z] });
        return id;
    };

    interface Triangle { indices: [string, string, string]; normal: THREE.Vector3; }
    const triangles: Triangle[] = [];
    const edgeToTriangles = new Map<string, number[]>();

    for (let i = 0; i < positions.length; i += 9) {
        const v1x = positions[i],   v1y = positions[i+1], v1z = positions[i+2];
        const v2x = positions[i+3], v2y = positions[i+4], v2z = positions[i+5];
        const v3x = positions[i+6], v3y = positions[i+7], v3z = positions[i+8];

        const id1 = getOrCreateNode(v1x, v1y, v1z);
        const id2 = getOrCreateNode(v2x, v2y, v2z);
        const id3 = getOrCreateNode(v3x, v3y, v3z);
        
        if (id1 === id2 || id2 === id3 || id1 === id3) continue;

        const u = new THREE.Vector3(v2x - v1x, v2y - v1y, v2z - v1z);
        const v = new THREE.Vector3(v3x - v1x, v3y - v1y, v3z - v1z);
        const normal = new THREE.Vector3().crossVectors(u, v).normalize();

        const triIndex = triangles.length;
        triangles.push({ indices: [id1, id2, id3], normal });

        const pairs = [[id1, id2], [id2, id3], [id3, id1]];
        for (const [a, b] of pairs) {
            const key = a < b ? `${a}|${b}` : `${b}|${a}`;
            if (!edgeToTriangles.has(key)) edgeToTriangles.set(key, []);
            edgeToTriangles.get(key)!.push(triIndex);
        }
    }

    const finalEdges: { fromNode: string, toNode: string }[] = [];
    const usedNodeIds = new Set<string>();

    edgeToTriangles.forEach((triIndices, key) => {
        let keepEdge = false;
        if (triIndices.length === 1) {
            keepEdge = true;
        } else if (triIndices.length === 2) {
            const n1 = triangles[triIndices[0]].normal;
            const n2 = triangles[triIndices[1]].normal;
            const dot = n1.dot(n2);
            if (dot < NORMAL_DOT_THRESHOLD) keepEdge = true;
        } else {
            keepEdge = true;
        }

        if (keepEdge) {
            const [idA, idB] = key.split('|');
            finalEdges.push({ fromNode: idA, toNode: idB });
            usedNodeIds.add(idA);
            usedNodeIds.add(idB);
        }
    });

    let finalNodes = nodesList.filter(n => usedNodeIds.has(n.id));

    if (finalNodes.length > 0) {
        const box = new THREE.Box3();
        finalNodes.forEach(n => box.expandByPoint(new THREE.Vector3(...n.position)));
        
        const center = new THREE.Vector3();
        box.getCenter(center);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const TARGET_SIZE = 200;
        const scaleFactor = maxDim > 0 ? TARGET_SIZE / maxDim : 1;

        finalNodes.forEach(n => {
            n.position[0] -= center.x;
            n.position[1] -= center.y;
            n.position[2] -= center.z;
            n.position[0] *= scaleFactor;
            n.position[1] *= scaleFactor;
            n.position[2] *= scaleFactor;
            n.position = n.position.map(v => Math.abs(v) < 0.001 ? 0 : v) as Vector3Tuple;
        });

        // --- SIMPLIFICATION PASS ---
        // REDUCED to 5.0mm.
        // This means nodes closer than 5mm WILL merge (fixing noisy imports).
        // Nodes at 10mm (like in our Test File) will NOT merge, but will form a Super Connector in UI.
        const simplified = simplifyGraph(finalNodes, finalEdges, 5.0);
        return simplified;
    }

    return { nodes: finalNodes, edges: finalEdges };
};
