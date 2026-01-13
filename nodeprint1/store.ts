
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import { GraphState, Vector3Tuple, ToolType, Selection, Node, Edge, Material, Panel, DrawingAxis, ProjectData, ProjectDocs, Language, AppModule, ConnectorType, ConnectorConfig, GraphActions, HistoryState, CameraView, SavedProject, AIFlowState, SelectionTarget, AIClarification } from './types';
import { INITIAL_MATERIALS, DEFAULT_SNAP } from './constants';
import { translations } from './locales';
import * as THREE from 'three';
import { processSTLFile, generateTestSTLFile } from './services/importService';

// MiniMax API - uses base path from Vite config
const getApiUrl = () => {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}api/minimax/v1/messages`.replace(/\/+/g, '/').replace(':/', '://');
};
const MINIMAX_API_URL = getApiUrl();
const MINIMAX_MODEL = 'MiniMax-M2.1';

const ORIGIN_ID = 'node-origin';

const getSegmentIntersection = (p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, p4: THREE.Vector3, tolerance = 0.5): THREE.Vector3 | null => {
  const u = p2.clone().sub(p1);
  const v = p4.clone().sub(p3);
  const w = p1.clone().sub(p3);
  const a = u.dot(u);
  const b = u.dot(v);
  const c = v.dot(v);
  const d = u.dot(w);
  const e = v.dot(w);
  const D = a * c - b * b;
  let sc, tc;
  if (D < 0.0000001) { sc = 0.0; tc = (b > c ? d / b : e / c); }
  else { sc = (b * e - c * d) / D; tc = (a * e - b * d) / D; }
  if (sc < 0.001 || sc > 0.999 || tc < 0.001 || tc > 0.999) return null;
  const closestOnP1 = p1.clone().add(u.multiplyScalar(sc));
  const closestOnP3 = p3.clone().add(v.multiplyScalar(tc));
  if (closestOnP1.distanceTo(closestOnP3) < tolerance) return closestOnP1.lerp(closestOnP3, 0.5);
  return null;
};

const getClusterNodes = (startNodeId: string, nodes: Record<string, Node>, edges: Record<string, Edge>, materials: Record<string, Material>): string[] => {
  const cluster = new Set<string>();
  const queue = [startNodeId];
  cluster.add(startNodeId);

  while (queue.length > 0) {
    const currId = queue.shift()!;
    Object.values(edges).forEach(edge => {
      if (edge.fromNode !== currId && edge.toNode !== currId) return;
      const neighborId = edge.fromNode === currId ? edge.toNode : edge.fromNode;
      if (cluster.has(neighborId)) return;
      const n1 = nodes[currId];
      const n2 = nodes[neighborId];
      const mat = materials[edge.materialId];
      if (!n1 || !n2 || !mat) return;
      const dist = new THREE.Vector3(...n1.position).distanceTo(new THREE.Vector3(...n2.position));
      const threshold = Math.max(mat.outerDimension * 2.5, 20.0);
      if (dist < threshold) {
        cluster.add(neighborId);
        queue.push(neighborId);
      }
    });
  }
  return Array.from(cluster);
}

const DEMO_NODES: Record<string, Node> = {
  'n1': { id: 'n1', position: [-50, 0, -50] },
  'n2': { id: 'n2', position: [50, 0, -50] },
  'n3': { id: 'n3', position: [50, 0, 50] },
  'n4': { id: 'n4', position: [-50, 0, 50] },
  'apex': {
    id: 'apex',
    position: [0, 80, 0],
    connectorType: 'ai_organic',
    customScad: '// Pre-generated demo',
    aiParams: {
      color: '#fb7185',
      metalness: 0.6,
      roughness: 0.2,
      shapeType: 'organic',
      distortion: 1.2,
      detail: 1
    }
  },
};

const DEMO_EDGES: Record<string, Edge> = {
  'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', materialId: 'straw' },
  'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', materialId: 'straw' },
  'e3': { id: 'e3', fromNode: 'n3', toNode: 'n4', materialId: 'straw' },
  'e4': { id: 'e4', fromNode: 'n4', toNode: 'n1', materialId: 'straw' },
  'e5': { id: 'e5', fromNode: 'n1', toNode: 'apex', materialId: 'pencil' },
  'e6': { id: 'e6', fromNode: 'n2', toNode: 'apex', materialId: 'pencil' },
  'e7': { id: 'e7', fromNode: 'n3', toNode: 'apex', materialId: 'pencil' },
  'e8': { id: 'e8', fromNode: 'n4', toNode: 'apex', materialId: 'pencil' },
};

const DEFAULT_DOCS: ProjectDocs = {
  readme: `# SKEL_CAD 🦴\n\nModular design for frame structures.`,
  todo: `# Tasks\n- [ ] Design stool`
};

const DEFAULT_AI_FLOW_STATE: AIFlowState = {
  stage: 'idle',
  clarifications: [],
  userAnswers: {},
  originalPrompt: ''
};

export const useStore = create<GraphState & GraphActions & { undoStack: HistoryState[] }>()(
  persist(
    (set, get) => ({
      nodes: DEMO_NODES,
      edges: DEMO_EDGES,
      materials: INITIAL_MATERIALS,
      panels: {},
      activeTool: 'select',
      activeModule: 'studio', // Default to Studio for testing as requested
      selection: null,
      gridSnap: DEFAULT_SNAP,
      requestedView: null,
      lockedAxis: null,
      undoStack: [],
      docs: DEFAULT_DOCS,
      language: 'ru',
      defaultConnectorType: 'simple',
      tolerance: 0.2,
      connectorConfig: {
        baseSize: 12,
        thickening: 0.2,
        taper: 0.3,
        neckLength: 15,
        smoothness: 0,
        primitiveShape: 'sphere',
        idTagsEnabled: true,
        printTreeMode: false
      },
      savedProjects: [],
      currentUser: null,
      isImporting: false,
      importThreshold: 20,
      isGeneratingConnector: false,
      highlightedNodeIds: [],
      // New V2 state
      focusTarget: null,
      aiFlowState: DEFAULT_AI_FLOW_STATE,
      pendingSTLFile: null,
      setHighlightedNodes: (ids) => set({ highlightedNodeIds: ids }),
      t: () => translations[get().language],
      setActiveModule: (module) => set({ activeModule: module, selection: null, activeTool: 'select', highlightedNodeIds: [] }),
      setLanguage: (language) => set({ language }),
      setDefaultConnectorType: (type) => set({ defaultConnectorType: type }),
      setTolerance: (val) => set({ tolerance: val }),
      updateConnectorConfig: (config) => set((state) => ({ connectorConfig: { ...state.connectorConfig, ...config } })),
      setImportThreshold: (angle) => set({ importThreshold: angle }),
      saveHistory: () => {
        const { nodes, edges, panels, undoStack } = get();
        const newStack = [...undoStack, {
          nodes: JSON.parse(JSON.stringify(nodes)),
          edges: JSON.parse(JSON.stringify(edges)),
          panels: JSON.parse(JSON.stringify(panels))
        }].slice(-50);
        set({ undoStack: newStack });
      },
      undo: () => {
        const { undoStack } = get();
        if (undoStack.length === 0) return;
        const prevState = undoStack[undoStack.length - 1];
        set({
          nodes: prevState.nodes,
          edges: prevState.edges,
          panels: prevState.panels || {},
          undoStack: undoStack.slice(0, -1),
          selection: null,
          highlightedNodeIds: []
        });
      },
      updateDoc: (key, content) => set((state) => ({ docs: { ...state.docs, [key]: content } })),
      updateEdgeLength: (edgeId, newLength) => {
        const state = get();
        const edge = state.edges[edgeId];
        if (!edge) return;
        const nodeA = state.nodes[edge.fromNode];
        const nodeB = state.nodes[edge.toNode];
        if (!nodeA || !nodeB) return;
        get().saveHistory();
        const posA = new THREE.Vector3(...nodeA.position);
        const posB = new THREE.Vector3(...nodeB.position);
        const direction = new THREE.Vector3().subVectors(posB, posA).normalize();
        const newPosB = posA.clone().add(direction.multiplyScalar(newLength));
        set((state) => ({ nodes: { ...state.nodes, [edge.toNode]: { ...state.nodes[edge.toNode], position: [newPosB.x, newPosB.y, newPosB.z] } } }));
      },
      scaleGlobal: (factor) => {
        get().saveHistory();
        set((state) => {
          const newNodes = { ...state.nodes };
          Object.keys(newNodes).forEach(id => {
            const p = newNodes[id].position;
            newNodes[id] = { ...newNodes[id], position: [p[0] * factor, p[1] * factor, p[2] * factor] };
          });
          return { nodes: newNodes };
        });
      },
      consolidateNodes: (threshold) => {
        get().saveHistory();
        const { nodes, edges } = get();
        let changed = true;
        let currentNodes = { ...nodes };
        let currentEdges = { ...edges };
        while (changed) {
          changed = false;
          const idsToRemove = new Set<string>();
          const replacements = new Map<string, string>();
          const ids = Object.keys(currentNodes);
          for (let i = 0; i < ids.length; i++) {
            if (idsToRemove.has(ids[i])) continue;
            for (let j = i + 1; j < ids.length; j++) {
              if (idsToRemove.has(ids[j])) continue;
              const p1 = new THREE.Vector3(...currentNodes[ids[i]].position);
              const p2 = new THREE.Vector3(...currentNodes[ids[j]].position);
              if (p1.distanceTo(p2) < threshold) {
                const newPos = p1.add(p2).multiplyScalar(0.5);
                currentNodes[ids[i]] = { ...currentNodes[ids[i]], position: newPos.toArray() as Vector3Tuple };
                idsToRemove.add(ids[j]);
                replacements.set(ids[j], ids[i]);
                changed = true;
              }
            }
          }
          if (changed) {
            const newEdgeMap: Record<string, Edge> = {};
            (Object.values(currentEdges) as Edge[]).forEach(e => {
              let from = e.fromNode;
              let to = e.toNode;
              while (replacements.has(from)) from = replacements.get(from)!;
              while (replacements.has(to)) to = replacements.get(to)!;
              if (from !== to) {
                const exists = (Object.values(newEdgeMap) as Edge[]).some(ne =>
                  (ne.fromNode === from && ne.toNode === to) || (ne.fromNode === to && ne.toNode === from)
                );
                if (!exists) newEdgeMap[e.id] = { ...e, fromNode: from, toNode: to };
              }
            });
            currentEdges = newEdgeMap;
            idsToRemove.forEach(id => delete currentNodes[id]);
          }
        }
        set({ nodes: currentNodes, edges: currentEdges, selection: null, highlightedNodeIds: [] });
      },
      splitAllLongEdges: () => {
        get().saveHistory();
        const { edges, nodes, materials } = get();
        const newNodes = { ...nodes };
        const newEdges = { ...edges };
        const edgesToDelete: string[] = [];
        let hasChanges = false;
        (Object.values(edges) as Edge[]).forEach(edge => {
          const mat = materials[edge.materialId];
          if (!mat || mat.maxLength <= 0) return;
          const n1 = newNodes[edge.fromNode];
          const n2 = newNodes[edge.toNode];
          if (!n1 || !n2) return;
          const start = new THREE.Vector3(...n1.position);
          const end = new THREE.Vector3(...n2.position);
          const dist = start.distanceTo(end);
          const effectiveLimit = mat.maxLength + (mat.insertionDepth * 2);
          if (dist > effectiveLimit) {
            hasChanges = true;
            edgesToDelete.push(edge.id);
            const segmentsCount = Math.ceil(dist / effectiveLimit);
            const segmentLength = dist / segmentsCount;
            const direction = end.clone().sub(start).normalize();
            let prevNodeId = edge.fromNode;
            for (let i = 1; i < segmentsCount; i++) {
              const newPos = start.clone().add(direction.clone().multiplyScalar(segmentLength * i));
              const newNodeId = uuidv4();
              newNodes[newNodeId] = { id: newNodeId, position: newPos.toArray() as Vector3Tuple };
              const newEdgeId = uuidv4();
              newEdges[newEdgeId] = { id: newEdgeId, fromNode: prevNodeId, toNode: newNodeId, materialId: edge.materialId };
              prevNodeId = newNodeId;
            }
            const finalEdgeId = uuidv4();
            newEdges[finalEdgeId] = { id: finalEdgeId, fromNode: prevNodeId, toNode: edge.toNode, materialId: edge.materialId };
          }
        });
        if (hasChanges) {
          edgesToDelete.forEach(id => delete newEdges[id]);
          set({ nodes: newNodes, edges: newEdges, selection: null });
        }
      },
      loadFullProject: (project) => {
        get().saveHistory();
        set({
          nodes: project.nodes,
          edges: project.edges,
          materials: project.materials,
          panels: project.panels || {},
          gridSnap: project.gridSnap || DEFAULT_SNAP,
          selection: null,
          activeTool: 'select',
          tolerance: project.tolerance || 0.2,
          connectorConfig: project.connectorConfig || {
            baseSize: 12, thickening: 0.2, taper: 0.3, neckLength: 15, smoothness: 0, primitiveShape: 'sphere', idTagsEnabled: true, printTreeMode: false
          },
          highlightedNodeIds: []
        });
      },
      loginMock: (username) => set({ currentUser: { name: username, avatar: `https://api.dicebear.com/7.x/shapes/svg?seed=${username}` } }),
      logoutMock: () => set({ currentUser: null }),
      saveProjectLocal: (name) => {
        const state = get();
        const projectData: ProjectData = {
          nodes: state.nodes,
          edges: state.edges,
          materials: state.materials,
          panels: state.panels,
          gridSnap: state.gridSnap,
          tolerance: state.tolerance,
          connectorConfig: state.connectorConfig,
          version: '1.0'
        };
        const newProject: SavedProject = { id: uuidv4(), name: name || `Project ${new Date().toLocaleDateString()}`, lastModified: Date.now(), data: projectData };
        set(state => ({ savedProjects: [newProject, ...state.savedProjects] }));
      },
      loadProjectLocal: (id) => { const project = get().savedProjects.find(p => p.id === id); if (project) get().loadFullProject(project.data); },
      deleteProjectLocal: (id) => set(state => ({ savedProjects: state.savedProjects.filter(p => p.id !== id) })),
      createNewProject: () => { get().saveHistory(); set({ nodes: {}, edges: {}, panels: {}, materials: INITIAL_MATERIALS, selection: null, activeTool: 'select', defaultConnectorType: 'simple', highlightedNodeIds: [] }); },
      resetToDemo: () => { get().saveHistory(); set({ nodes: DEMO_NODES, edges: DEMO_EDGES, panels: {}, materials: INITIAL_MATERIALS, selection: null, activeTool: 'select', defaultConnectorType: 'simple', highlightedNodeIds: [] }); },
      setGraph: (nodesArr, edgesArr) => {
        get().saveHistory();
        const materialId = Object.keys(get().materials)[0];
        const newNodes: Record<string, Node> = {};
        nodesArr.forEach(n => { newNodes[n.id] = n; });
        const newEdges: Record<string, Edge> = {};
        edgesArr.forEach(e => { const id = uuidv4(); newEdges[id] = { id, ...e, materialId }; });
        set({ nodes: newNodes, edges: newEdges, panels: {}, selection: null, activeTool: 'select', highlightedNodeIds: [] });
      },
      requestView: (view) => set({ requestedView: view }),
      setLockedAxis: (axis) => set({ lockedAxis: axis }),
      addNode: (position) => {
        get().saveHistory();
        const id = uuidv4();
        const pos = new THREE.Vector3(...position);
        const { edges, nodes } = get();
        let splitEdgeId: string | null = null;
        for (const eId in edges) {
          const edge = edges[eId];
          const n1 = nodes[edge.fromNode];
          const n2 = nodes[edge.toNode];
          if (!n1 || !n2) continue;
          const start = new THREE.Vector3(...n1.position);
          const end = new THREE.Vector3(...n2.position);
          const line = new THREE.Line3(start, end);
          const closest = new THREE.Vector3();
          line.closestPointToPoint(pos, true, closest);
          if (closest.distanceTo(pos) < 0.1) {
            if (pos.distanceTo(start) > 0.1 && pos.distanceTo(end) > 0.1) {
              splitEdgeId = eId;
              break;
            }
          }
        }
        if (splitEdgeId) {
          const edgeToSplit = edges[splitEdgeId];
          const newNode: Node = { id, position };
          const e1Id = uuidv4();
          const e2Id = uuidv4();
          const edge1: Edge = { ...edgeToSplit, id: e1Id, toNode: id };
          const edge2: Edge = { ...edgeToSplit, id: e2Id, fromNode: id };
          set((state) => {
            const newEdges = { ...state.edges };
            delete newEdges[splitEdgeId as string];
            newEdges[e1Id] = edge1;
            newEdges[e2Id] = edge2;
            return { nodes: { ...state.nodes, [id]: newNode }, edges: newEdges, highlightedNodeIds: [] };
          });
        } else {
          set((state) => ({ nodes: { ...state.nodes, [id]: { id, position } }, highlightedNodeIds: [] }));
        }
        return id;
      },
      updateNode: (id, updates) => { get().saveHistory(); set((state) => ({ nodes: { ...state.nodes, [id]: { ...state.nodes[id], ...updates } } })); },
      addEdge: (fromNode, toNode) => {
        if (fromNode === toNode) return;
        const existing = (Object.values(get().edges) as Edge[]).find(e => (e.fromNode === fromNode && e.toNode === toNode) || (e.fromNode === toNode && e.toNode === fromNode));
        if (existing) return;
        get().saveHistory();
        const { nodes, edges } = get();
        const nA = nodes[fromNode], nB = nodes[toNode];
        if (!nA || !nB) return;
        const start = new THREE.Vector3(...nA.position), end = new THREE.Vector3(...nB.position);
        const intersections: { point: THREE.Vector3, edgeId: string }[] = [];
        (Object.values(edges) as Edge[]).forEach(edge => {
          if (edge.fromNode === fromNode || edge.fromNode === toNode || edge.toNode === fromNode || edge.toNode === toNode) return;
          const p1 = nodes[edge.fromNode], p2 = nodes[edge.toNode];
          if (!p1 || !p2) return;
          const segStart = new THREE.Vector3(...p1.position), segEnd = new THREE.Vector3(...p2.position);
          const hit = getSegmentIntersection(start, end, segStart, segEnd);
          if (hit) intersections.push({ point: hit, edgeId: edge.id });
        });
        intersections.sort((a, b) => a.point.distanceTo(start) - b.point.distanceTo(start));
        const newEdgesToAdd: Record<string, Edge> = {}, newNodesToAdd: Record<string, Node> = {}, edgesToDelete: string[] = [];
        const materialId = Object.keys(get().materials)[0];
        let prevNodeId = fromNode;
        intersections.forEach(hit => {
          const newNodeId = uuidv4();
          newNodesToAdd[newNodeId] = { id: newNodeId, position: hit.point.toArray() as Vector3Tuple };
          if (!edgesToDelete.includes(hit.edgeId)) {
            edgesToDelete.push(hit.edgeId);
            const oldEdge = edges[hit.edgeId];
            const e1Id = uuidv4(), e2Id = uuidv4();
            newEdgesToAdd[e1Id] = { ...oldEdge, id: e1Id, toNode: newNodeId };
            newEdgesToAdd[e2Id] = { ...oldEdge, id: e2Id, fromNode: newNodeId };
          }
          const newSegId = uuidv4();
          newEdgesToAdd[newSegId] = { id: newSegId, fromNode: prevNodeId, toNode: newNodeId, materialId };
          prevNodeId = newNodeId;
        });
        const finalSegId = uuidv4();
        newEdgesToAdd[finalSegId] = { id: finalSegId, fromNode: prevNodeId, toNode: toNode, materialId };
        set(state => {
          const nextEdges = { ...state.edges };
          edgesToDelete.forEach(id => delete nextEdges[id]);
          return { nodes: { ...state.nodes, ...newNodesToAdd }, edges: { ...nextEdges, ...newEdgesToAdd } };
        });
      },
      updateEdge: (id, updates) => { get().saveHistory(); set((state) => ({ edges: { ...state.edges, [id]: { ...state.edges[id], ...updates } } })); },
      deleteNode: (id) => {
        if (id === ORIGIN_ID) return;
        get().saveHistory();
        set((state) => {
          const newNodes = { ...state.nodes }; delete newNodes[id];
          const newEdges = { ...state.edges };
          Object.keys(newEdges).forEach(edgeId => { if (newEdges[edgeId].fromNode === id || newEdges[edgeId].toNode === id) delete newEdges[edgeId]; });
          // Also delete panels connected to this node
          const newPanels = { ...state.panels };
          (Object.values(newPanels) as Panel[]).forEach(p => {
            if (p.nodeIds.includes(id)) delete newPanels[p.id];
          });
          return { nodes: newNodes, edges: newEdges, panels: newPanels, selection: state.selection?.id === id ? null : state.selection, highlightedNodeIds: [] };
        });
      },
      deleteEdge: (id) => { get().saveHistory(); set((state) => { const newEdges = { ...state.edges }; delete newEdges[id]; return { edges: newEdges, selection: state.selection?.id === id ? null : state.selection, highlightedNodeIds: [] }; }); },
      moveNode: (id, position) => set((state) => ({ nodes: { ...state.nodes, [id]: { ...state.nodes[id], position } } })),
      setTool: (tool) => set({ activeTool: tool, selection: tool === 'draw' ? get().selection : null, lockedAxis: null, highlightedNodeIds: [] }),
      setSelection: (selection) => {
        let highlights: string[] = [];
        if (selection && selection.type === 'node') {
          const { nodes, edges, materials } = get();
          highlights = getClusterNodes(selection.id, nodes, edges, materials);
        }
        set({ selection, lockedAxis: null, highlightedNodeIds: highlights });
      },
      updateMaterial: (id, updates) => { get().saveHistory(); set((state) => ({ materials: { ...state.materials, [id]: { ...state.materials[id], ...updates } } })); },
      addMaterial: (material) => { get().saveHistory(); const id = uuidv4(); set((state) => ({ materials: { ...state.materials, [id]: { id, ...material } } })); },

      // --- PANEL ACTIONS ---
      addPanel: (nodeIds, config) => {
        get().saveHistory();
        const id = uuidv4();
        const defaultPanel: Panel = {
          id,
          nodeIds,
          thickness: 2, // Default
          offset: 0, // Default gap 0mm (max 5mm)
          color: 'rgba(255, 255, 255, 0.5)',
          opacity: 0.5,
          ...config
        };
        set(state => ({ panels: { ...state.panels, [id]: defaultPanel }, selection: { type: 'panel', id } }));
      },
      updatePanel: (id, updates) => {
        get().saveHistory();
        set(state => ({ panels: { ...state.panels, [id]: { ...state.panels[id], ...updates } } }));
      },
      deletePanel: (id) => {
        get().saveHistory();
        set(state => {
          const newPanels = { ...state.panels };
          delete newPanels[id];
          return { panels: newPanels, selection: null };
        });
      },

      setGridSnap: (snap) => set({ gridSnap: snap }),
      importTestModel: () => {
        get().createNewProject();
        const file = generateTestSTLFile();
        get().importMesh(file);
      },
      importMesh: async (file) => {
        set({ isImporting: true });
        const { importThreshold } = get();
        await new Promise(r => setTimeout(r, 100));
        try {
          const { nodes: importedNodes, edges: importedEdges } = await processSTLFile(file, importThreshold);
          if (importedNodes.length === 0) return;
          get().saveHistory();
          const nodesRecord: Record<string, Node> = {};
          importedNodes.forEach(n => nodesRecord[n.id] = n);
          const defaultMat = Object.keys(get().materials)[0];
          const edgesRecord: Record<string, Edge> = {};
          importedEdges.forEach(e => {
            const id = uuidv4();
            edgesRecord[id] = { id, fromNode: e.fromNode, toNode: e.toNode, materialId: defaultMat };
          });
          set(state => ({ nodes: { ...state.nodes, ...nodesRecord }, edges: { ...state.edges, ...edgesRecord }, selection: null }));
        } finally { set({ isImporting: false }); }
      },
      generateAIConnector: async (nodeId, mode, userPrompt) => {
        const node = get().nodes[nodeId];
        if (!node) return;
        set({ isGeneratingConnector: true });
        try {
          const systemPrompt = `You are a 3D connector geometry generator for CAD software.
Generate custom connector geometry for 3D printing based on user descriptions.

IMPORTANT: Respond ONLY with valid JSON in this exact format:
{
  "scad": "// OpenSCAD code here",
  "visuals": {
    "color": "#hexcolor",
    "metalness": 0.5,
    "roughness": 0.5,
    "shapeType": "organic|crystalline|architectural",
    "distortion": 0.3,
    "detail": 5
  }
}

The OpenSCAD code should create a connector centered at [0,0,0].
Style: ${mode === 'strict' ? 'Technical/Geometric - clean lines, precise angles' : 'Organic/Bionic - flowing curves, natural forms'}.`;

          const response = await fetch(MINIMAX_API_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: MINIMAX_MODEL,
              max_tokens: 4096,
              system: systemPrompt,
              messages: [
                { role: 'user', content: `Generate custom 3D connector geometry: ${userPrompt}` }
              ]
            })
          });

          if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
          }

          const result = await response.json();

          // Extract text content from MiniMax response
          let textContent = '';
          if (result.content && Array.isArray(result.content)) {
            const textBlock = result.content.find((block: any) => block.type === 'text');
            if (textBlock) {
              textContent = textBlock.text;
            }
          }

          // Parse JSON (may be wrapped in code block)
          let jsonStr = textContent;
          const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)```/);
          if (jsonMatch) {
            jsonStr = jsonMatch[1].trim();
          }

          const json = JSON.parse(jsonStr || "{}");

          if (json.scad) {
            get().updateNode(nodeId, {
              customScad: json.scad,
              aiParams: json.visuals,
              connectorType: mode === 'strict' ? 'ai_strict' : 'ai_organic'
            });
          }
        } catch (e) {
          console.error("AI Generation failed", e);
        } finally {
          set({ isGeneratingConnector: false });
        }
      },

      // --- NEW V2 ACTIONS ---
      setFocusTarget: (target) => set({ focusTarget: target }),

      analyzePrompt: async (prompt) => {
        set({ aiFlowState: { ...DEFAULT_AI_FLOW_STATE, stage: 'analyzing', originalPrompt: prompt } });

        try {
          const systemPrompt = `You are an AI assistant analyzing 3D structure requests.
Analyze the user's request for a 3D frame structure.

If the request is CLEAR and SPECIFIC (has dimensions, shape type, material preferences), return:
{ "ready": true }

If clarification is needed, return:
{
  "ready": false,
  "clarifications": [
    {
      "question": "Какие размеры должна иметь конструкция?",
      "options": [
        { "label": "Малая (100мм)", "value": "100" },
        { "label": "Средняя (200мм)", "value": "200" },
        { "label": "Большая (500мм)", "value": "500" }
      ],
      "fieldType": "select"
    }
  ]
}

Be strict - always ask for clarification unless the request explicitly contains dimensions and structure type.
Respond ONLY with valid JSON.`;

          const response = await fetch(MINIMAX_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: MINIMAX_MODEL,
              max_tokens: 2048,
              system: systemPrompt,
              messages: [{ role: 'user', content: prompt }]
            })
          });

          if (!response.ok) throw new Error(`API error: ${response.status}`);

          const result = await response.json();
          let textContent = '';
          if (result.content && Array.isArray(result.content)) {
            const textBlock = result.content.find((block: any) => block.type === 'text');
            if (textBlock) textContent = textBlock.text;
          }

          let jsonStr = textContent;
          const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)```/);
          if (jsonMatch) jsonStr = jsonMatch[1].trim();

          const data = JSON.parse(jsonStr || '{"ready": true}');

          if (data.ready) {
            // No clarification needed, generate directly
            await get().generateFromClarified();
          } else {
            // Show clarification form
            set({
              aiFlowState: {
                stage: 'clarifying',
                clarifications: data.clarifications || [],
                userAnswers: {},
                originalPrompt: prompt
              }
            });
          }
        } catch (e) {
          console.error('AI Analysis failed', e);
          // Fallback: generate directly without clarification
          await get().generateFromClarified();
        }
      },

      submitClarifications: (answers) => {
        set((state) => ({
          aiFlowState: {
            ...state.aiFlowState,
            userAnswers: answers
          }
        }));
      },

      generateFromClarified: async () => {
        const { aiFlowState } = get();
        set({ aiFlowState: { ...aiFlowState, stage: 'generating' } });

        try {
          let refinedPrompt = aiFlowState.originalPrompt;

          // Add clarification answers to prompt
          if (Object.keys(aiFlowState.userAnswers).length > 0) {
            const clarifications = aiFlowState.clarifications.map((c, i) => {
              const answer = aiFlowState.userAnswers[`q${i}`] || aiFlowState.userAnswers[c.question];
              return answer ? `${c.question}: ${answer}` : null;
            }).filter(Boolean).join('\n');

            refinedPrompt = `${aiFlowState.originalPrompt}\n\nUser specifications:\n${clarifications}`;
          }

          const systemPrompt = `You are a 3D FRAME STRUCTURE generator for CAD software.
You create WIREFRAME skeletons (nodes connected by edges), NOT solid objects.

CRITICAL RULES:
1. ALL nodes MUST be connected - no isolated/floating parts
2. Structure must be ONE connected piece (every node reachable from any other)
3. Default size: 100x100x100mm (if user doesn't specify dimensions)
4. Center at [0,0,0], Y-axis pointing UP
5. Units: millimeters (mm)

IMPORTANT: Respond ONLY with valid JSON:
{
  "nodes": [{"id": "n1", "position": [x, y, z]}],
  "edges": [{"fromNode": "n1", "toNode": "n2"}]
}`;

          const response = await fetch(MINIMAX_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: MINIMAX_MODEL,
              max_tokens: 4096,
              system: systemPrompt,
              messages: [{ role: 'user', content: `Generate a 3D frame structure for: ${refinedPrompt}` }]
            })
          });

          if (!response.ok) throw new Error(`API error: ${response.status}`);

          const result = await response.json();
          let textContent = '';
          if (result.content && Array.isArray(result.content)) {
            const textBlock = result.content.find((block: any) => block.type === 'text');
            if (textBlock) textContent = textBlock.text;
          }

          let jsonStr = textContent;
          const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)```/);
          if (jsonMatch) jsonStr = jsonMatch[1].trim();

          const data = JSON.parse(jsonStr) as { nodes: Node[], edges: { fromNode: string, toNode: string }[] };

          if (data.nodes && data.edges && data.nodes.length > 0) {
            get().setGraph(data.nodes, data.edges);
            set({ activeModule: 'builder' }); // Auto-switch to builder mode
          }
        } catch (e) {
          console.error('AI Generation failed', e);
        } finally {
          set({ aiFlowState: DEFAULT_AI_FLOW_STATE });
        }
      },

      resetAIFlow: () => set({ aiFlowState: DEFAULT_AI_FLOW_STATE }),

      setPendingSTLFile: (file) => set({ pendingSTLFile: file }),

      reimportSTL: async (threshold) => {
        const { pendingSTLFile } = get();
        if (!pendingSTLFile) return;

        set({ isImporting: true, importThreshold: threshold });
        await new Promise(r => setTimeout(r, 50));

        try {
          const { nodes: importedNodes, edges: importedEdges } = await processSTLFile(pendingSTLFile, threshold);
          if (importedNodes.length === 0) return;

          get().saveHistory();
          const nodesRecord: Record<string, Node> = {};
          importedNodes.forEach(n => nodesRecord[n.id] = n);
          const defaultMat = Object.keys(get().materials)[0];
          const edgesRecord: Record<string, Edge> = {};
          importedEdges.forEach(e => {
            const id = uuidv4();
            edgesRecord[id] = { id, fromNode: e.fromNode, toNode: e.toNode, materialId: defaultMat };
          });

          set({ nodes: nodesRecord, edges: edgesRecord, panels: {}, selection: null });
        } finally {
          set({ isImporting: false });
        }
      }
    }),
    {
      name: 'skel_cad_v7',
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        materials: state.materials,
        panels: state.panels,
        gridSnap: state.gridSnap,
        docs: state.docs,
        language: state.language,
        defaultConnectorType: state.defaultConnectorType,
        tolerance: state.tolerance,
        connectorConfig: state.connectorConfig,
        savedProjects: state.savedProjects,
        currentUser: state.currentUser,
        importThreshold: state.importThreshold
      })
    }
  )
);
