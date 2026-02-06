/**
 * Project Store - File I/O Slice
 *
 * File import/export and multi-project operations.
 */

import type {
  SliceCreator,
  FileIoActions,
  MultiProjectActions,
  Node,
  Edge,
  ArcEdge,
  Panel,
  Constraint,
  ConstructionLine,
  ReferencePoint,
  CustomProfile,
  ProjectData,
} from '../types';
import { initialState } from '../initialState';
import { PROJECT_VERSION } from '../../../types/project';
import {
  createNPrintZip,
  loadNPrintZip,
  nprintToProjectData,
  detectFileType,
} from '../../../services/nprintContainerService';
import { getSkelcadClient } from '../../../services';

export const createFileIoSlice: SliceCreator<FileIoActions> = (set, get) => ({
  createProject: async (name: string) => {
    set(() => ({
      ...initialState,
      name,
      profiles: get().profiles,
      profilesLoaded: get().profilesLoaded,
    }));

    try {
      const client = getSkelcadClient();
      const result = await client.createProject(name);
      set(() => ({
        projectId: result.projectId,
        branchId: result.branchId,
        snapshotId: (result as { snapshotId?: string }).snapshotId || null,
      }));
    } catch (error) {
      console.error('Failed to create project:', error);
      set(() => ({ lastError: 'Failed to create project' }));
    }
  },

  loadProject: async (projectId: string, branchId: string) => {
    try {
      const client = getSkelcadClient();
      // Use getSnapshot if loadProject doesn't exist
      const result = await client.getSnapshot(projectId, branchId) as {
        snapshotId?: string;
        nodes?: Record<string, Node>;
        edges?: Record<string, Edge>;
        name?: string;
      };

      set(() => ({
        projectId,
        branchId,
        snapshotId: result.snapshotId || null,
        nodes: result.nodes || {},
        edges: result.edges || {},
        name: result.name || 'Loaded Project',
      }));
    } catch (error) {
      console.error('Failed to load project:', error);
      set(() => ({ lastError: 'Failed to load project' }));
    }
  },

  exportProjectState: () => {
    const state = get();
    return {
      version: '1.1',
      exportedAt: new Date().toISOString(),
      name: state.name,
      nodes: state.nodes,
      edges: state.edges,
      arcEdges: state.arcEdges,
      panels: state.panels,
      constraints: state.constraints,
      constructionLines: state.constructionLines,
      referencePoints: state.referencePoints,
      connectorConfig: state.connectorConfig,
      customProfiles: state.customProfiles,
    };
  },

  importProjectState: (data: object) => {
    const state = data as {
      name?: string;
      nodes?: Record<string, Node>;
      edges?: Record<string, Edge>;
      arcEdges?: Record<string, ArcEdge>;
      panels?: Record<string, Panel>;
      constraints?: Record<string, Constraint>;
      constructionLines?: Record<string, ConstructionLine>;
      referencePoints?: Record<string, ReferencePoint>;
      connectorConfig?: typeof initialState.connectorConfig;
      customProfiles?: Record<string, CustomProfile>;
    };

    set(() => ({
      name: state.name ?? 'Imported Project',
      nodes: state.nodes ?? {},
      edges: state.edges ?? {},
      arcEdges: state.arcEdges ?? {},
      panels: state.panels ?? {},
      constraints: state.constraints ?? {},
      constructionLines: state.constructionLines ?? {},
      referencePoints: state.referencePoints ?? {},
      connectorConfig: state.connectorConfig ?? initialState.connectorConfig,
      customProfiles: state.customProfiles ?? {},
      connectors: {},
    }));
  },

  downloadProjectFile: (filename?: string) => {
    const state = get().exportProjectState();
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename ?? `nodeprint-project-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  loadProjectFile: async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      get().importProjectState(data);
    } catch (error) {
      console.error('Failed to load project file:', error);
      set(() => ({ lastError: 'Failed to load project file' }));
    }
  },

  getShareDataUrl: () => {
    const state = get().exportProjectState();
    const json = JSON.stringify(state);
    const base64 = btoa(unescape(encodeURIComponent(json)));
    return `${window.location.origin}?data=${base64}`;
  },

  exportToNPrint: async (options) => {
    const state = get();
    const projectData = get().toProjectData(state.currentProjectId || crypto.randomUUID());
    const blob = await createNPrintZip(projectData, state.connectors, options);
    return blob;
  },

  downloadNPrintFile: async (filename, options) => {
    const state = get();
    const blob = await get().exportToNPrint(options);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename ?? `${state.name.replace(/\s+/g, '-').toLowerCase()}.nprint`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  loadNPrintFile: async (file, _options) => {
    const loaded = await loadNPrintZip(file);
    return loaded;
  },

  importFromFile: async (file, options) => {
    try {
      const fileType = detectFileType(file);

      if (fileType === 'nprint') {
        const loaded = await loadNPrintZip(file);
        const projectData = nprintToProjectData(loaded, options);

        if (options?.merge) {
          const state = get();
          const offset = options.mergeOffset || [0, 0, 0];
          const offsetNodes: Record<string, Node> = {};
          const offsetEdges: Record<string, Edge> = {};
          const idMap: Record<string, string> = {};

          for (const [id, node] of Object.entries(projectData.nodes)) {
            const newId = `merged_${id}`;
            idMap[id] = newId;
            offsetNodes[newId] = {
              ...node,
              id: newId,
              position: [
                node.position[0] + offset[0],
                node.position[1] + offset[1],
                node.position[2] + offset[2],
              ],
            };
          }

          for (const [id, edge] of Object.entries(projectData.edges)) {
            const newId = `merged_${id}`;
            offsetEdges[newId] = {
              ...edge,
              id: newId,
              fromNode: idMap[edge.fromNode] || edge.fromNode,
              toNode: idMap[edge.toNode] || edge.toNode,
            };
          }

          set(() => ({
            nodes: { ...state.nodes, ...offsetNodes },
            edges: { ...state.edges, ...offsetEdges },
            customProfiles: { ...state.customProfiles, ...projectData.customProfiles },
          }));
        } else {
          get().loadFromProjectData(projectData);
        }
      } else if (fileType === 'json') {
        const text = await file.text();
        const data = JSON.parse(text);
        get().importProjectState(data);
      } else {
        throw new Error(`Unknown file format: ${file.name}`);
      }
    } catch (error) {
      console.error('Failed to import file:', error);
      set(() => ({ lastError: `Failed to import file: ${error instanceof Error ? error.message : 'Unknown error'}` }));
      throw error;
    }
  },
});

export const createMultiProjectSlice: SliceCreator<MultiProjectActions> = (set, get) => ({
  toProjectData: (id: string): ProjectData => {
    const state = get();
    return {
      id,
      name: state.name,
      version: PROJECT_VERSION,
      nodes: state.nodes,
      edges: state.edges,
      arcEdges: state.arcEdges,
      panels: state.panels,
      constraints: state.constraints,
      constructionLines: state.constructionLines,
      referencePoints: state.referencePoints,
      connectorConfig: state.connectorConfig,
      customProfiles: state.customProfiles,
    };
  },

  loadFromProjectData: (data: ProjectData) => {
    set(() => ({
      currentProjectId: data.id,
      name: data.name,
      nodes: data.nodes ?? {},
      edges: data.edges ?? {},
      arcEdges: data.arcEdges ?? {},
      panels: data.panels ?? {},
      constraints: data.constraints ?? {},
      constructionLines: data.constructionLines ?? {},
      referencePoints: data.referencePoints ?? {},
      connectorConfig: data.connectorConfig ?? initialState.connectorConfig,
      customProfiles: data.customProfiles ?? {},
      connectors: {},
    }));
  },

  setCurrentProjectId: (id: string | null) => {
    set(() => ({ currentProjectId: id }));
  },
});
