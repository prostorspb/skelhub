/**
 * Connectors Slice
 *
 * Manages connector state and configuration.
 */

import type { StateCreator } from 'zustand';
import type { Connector } from '@nodeprint/types';

export interface CoreConfig {
  shape: 'sphere' | 'ellipsoid';
  size: number;
}

export interface ConnectorConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness: number;
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  chamferEntry: number;
  chamferTransition: number;
  transitionType: 'sharp' | 'chamfer' | 'fillet';
  clusterThreshold: number;
  enableClustering: boolean;
}

export interface ConnectorsSliceState {
  connectors: Record<string, Connector>;
  connectorConfig: ConnectorConfig;
}

export interface ConnectorsSliceActions {
  addConnector: (connector: Connector) => void;
  updateConnector: (id: string, updates: Partial<Connector>) => void;
  deleteConnector: (id: string) => void;
  updateConnectorConfig: (config: Partial<ConnectorConfig>) => void;
}

export type ConnectorsSlice = ConnectorsSliceState & ConnectorsSliceActions;

const defaultConnectorConfig: ConnectorConfig = {
  coreConfig: { shape: 'sphere', size: 0 },
  tolerance: 0.2,
  wallThickness: 2,
  insertionDepth: 15,
  gripLength: 8,
  neckLength: 3,
  chamferEntry: 1,
  chamferTransition: 2,
  transitionType: 'chamfer',
  clusterThreshold: 20,
  enableClustering: true,
};

const initialState: ConnectorsSliceState = {
  connectors: {},
  connectorConfig: defaultConnectorConfig,
};

export const createConnectorsSlice: StateCreator<
  ConnectorsSlice,
  [],
  [],
  ConnectorsSlice
> = (set) => ({
  ...initialState,

  addConnector: (connector: Connector) => {
    set((state) => ({
      connectors: { ...state.connectors, [connector.id]: connector },
    }));
  },

  updateConnector: (id: string, updates: Partial<Connector>) => {
    set((state) => ({
      connectors: {
        ...state.connectors,
        [id]: { ...state.connectors[id], ...updates },
      },
    }));
  },

  deleteConnector: (id: string) => {
    set((state) => {
      const newConnectors = { ...state.connectors };
      delete newConnectors[id];
      return { connectors: newConnectors };
    });
  },

  updateConnectorConfig: (config: Partial<ConnectorConfig>) => {
    set((state) => ({
      connectorConfig: {
        ...state.connectorConfig,
        ...config,
        coreConfig: config.coreConfig
          ? { ...state.connectorConfig.coreConfig, ...config.coreConfig }
          : state.connectorConfig.coreConfig,
      },
    }));
  },
});
