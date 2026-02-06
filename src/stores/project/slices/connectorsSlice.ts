/**
 * Project Store - Connectors Slice
 *
 * Connector generation via Engine API.
 */

import type { SliceCreator, ConnectorActions, Connector, ConnectorConfig } from '../types';
import {
  generateConnector,
  generateAllConnectors,
  detectClusters,
} from '../../../services';

export const createConnectorsSlice: SliceCreator<ConnectorActions> = (set, get) => ({
  generateConnector: async (nodeId: string) => {
    const { snapshotId, connectorConfig, nodes } = get();

    if (!nodes[nodeId]) {
      set(() => ({ lastError: 'Node not found' }));
      return null;
    }

    if (!snapshotId) {
      set(() => ({ lastError: 'No active snapshot' }));
      return null;
    }

    set(() => ({ isGeneratingConnectors: true, lastError: null }));

    try {
      const result = await generateConnector(snapshotId, nodeId, {
        coreConfig: connectorConfig.coreConfig,
        tolerance: connectorConfig.tolerance,
        style: 'simple',
      });

      set((state) => ({
        connectors: {
          ...state.connectors,
          [result.connectorId]: {
            id: result.connectorId,
            type: 'rigid',
            nodeIds: [nodeId],
            geometryId: result.geometryId,
            coreConfig: connectorConfig.coreConfig,
            ports: [],
            geometry: {
              kind: 'rigid',
              core: connectorConfig.coreConfig,
            },
            style: 'simple',
          },
        },
        isGeneratingConnectors: false,
      }));

      return result;
    } catch (error) {
      console.error('Failed to generate connector:', error);
      set(() => ({
        isGeneratingConnectors: false,
        lastError: 'Failed to generate connector',
      }));
      return null;
    }
  },

  generateAllConnectors: async () => {
    const { snapshotId, nodes, edges, profiles, connectorConfig } = get();

    if (!snapshotId) {
      set(() => ({ lastError: 'No active snapshot' }));
      return;
    }

    set(() => ({ isGeneratingConnectors: true, lastError: null }));

    try {
      const clusters = detectClusters(nodes, edges, profiles);
      const clusterLeaders = clusters.map((cluster) => cluster[0]);

      const { results, failed } = await generateAllConnectors(
        snapshotId,
        clusterLeaders,
        {
          coreConfig: connectorConfig.coreConfig,
          tolerance: connectorConfig.tolerance,
          style: 'simple',
        }
      );

      const newConnectors: Record<string, Connector> = {};
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const cluster = clusters[i];
        newConnectors[result.connectorId] = {
          id: result.connectorId,
          type: 'rigid',
          nodeIds: cluster,
          geometryId: result.geometryId,
          coreConfig: connectorConfig.coreConfig,
          ports: [],
          geometry: {
            kind: 'rigid',
            core: connectorConfig.coreConfig,
          },
          style: 'simple',
        };
      }

      set(() => ({
        connectors: newConnectors,
        isGeneratingConnectors: false,
        lastError:
          failed.length > 0
            ? `${failed.length} connector(s) failed to generate`
            : null,
      }));
    } catch (error) {
      console.error('Failed to generate connectors:', error);
      set(() => ({
        isGeneratingConnectors: false,
        lastError: 'Failed to generate connectors',
      }));
    }
  },

  updateConnectorConfig: (config: Partial<ConnectorConfig>) => {
    set((state) => {
      const newConfig = {
        ...state.connectorConfig,
        coreConfig: config.coreConfig
          ? { ...state.connectorConfig.coreConfig, ...config.coreConfig }
          : state.connectorConfig.coreConfig,
      };
      if (config.tolerance !== undefined) newConfig.tolerance = config.tolerance;
      if (config.wallThickness !== undefined) newConfig.wallThickness = config.wallThickness;
      if (config.insertionDepth !== undefined) newConfig.insertionDepth = config.insertionDepth;
      if (config.gripLength !== undefined) newConfig.gripLength = config.gripLength;
      if (config.neckLength !== undefined) newConfig.neckLength = config.neckLength;
      if (config.chamferEntry !== undefined) newConfig.chamferEntry = config.chamferEntry;
      if (config.chamferTransition !== undefined) newConfig.chamferTransition = config.chamferTransition;
      if (config.transitionType !== undefined) newConfig.transitionType = config.transitionType;
      if (config.clusterThreshold !== undefined) newConfig.clusterThreshold = config.clusterThreshold;
      if (config.enableClustering !== undefined) newConfig.enableClustering = config.enableClustering;
      return { connectorConfig: newConfig };
    });
  },
});
