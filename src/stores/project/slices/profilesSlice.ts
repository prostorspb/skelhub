/**
 * Project Store - Profiles Slice
 *
 * Profile and custom profile operations.
 */

import type { SliceCreator, ProfileActions, CustomProfile } from '../types';
import { getProfiles, detectClusters } from '../../../services';

export const createProfilesSlice: SliceCreator<ProfileActions> = (set, get) => ({
  loadProfiles: async () => {
    try {
      const profiles = await getProfiles();
      const profileMap: Record<string, typeof profiles[0]> = {};
      for (const profile of profiles) {
        profileMap[profile.id] = profile;
      }
      set(() => ({ profiles: profileMap, profilesLoaded: true }));
    } catch (error) {
      console.error('Failed to load profiles:', error);
      set(() => ({ lastError: 'Failed to load profiles' }));
    }
  },

  addCustomProfile: (profile) => {
    const id = `custom_${crypto.randomUUID()}`;
    const customProfile: CustomProfile = {
      ...profile,
      id,
      isCustom: true,
      createdAt: Date.now(),
    };
    set((state) => ({
      customProfiles: { ...state.customProfiles, [id]: customProfile },
    }));
    return id;
  },

  updateCustomProfile: (id, updates) => {
    set((state) => {
      const existing = state.customProfiles[id];
      if (!existing) return state;
      return {
        customProfiles: {
          ...state.customProfiles,
          [id]: { ...existing, ...updates },
        },
      };
    });
  },

  deleteCustomProfile: (id) => {
    set((state) => {
      const newCustomProfiles = { ...state.customProfiles };
      delete newCustomProfiles[id];
      return { customProfiles: newCustomProfiles };
    });
  },

  calculateSuggestedDiameter: () => {
    const { nodes } = get();
    const nodeArray = Object.values(nodes);

    if (nodeArray.length < 2) return 6;

    const positions = nodeArray.map(n => n.position);
    const minX = Math.min(...positions.map(p => p[0]));
    const maxX = Math.max(...positions.map(p => p[0]));
    const minY = Math.min(...positions.map(p => p[1]));
    const maxY = Math.max(...positions.map(p => p[1]));
    const minZ = Math.min(...positions.map(p => p[2]));
    const maxZ = Math.max(...positions.map(p => p[2]));

    const avgDimension = ((maxX - minX) + (maxY - minY) + (maxZ - minZ)) / 3;
    const suggested = avgDimension / 60;

    return Math.max(1, Math.min(suggested, 25));
  },
});

// Cluster operations (small, included here)
export interface ClusterActions {
  getClusters: () => string[][];
}

export const createClusterSlice: SliceCreator<ClusterActions> = (_set, get) => ({
  getClusters: () => {
    const { nodes, edges, profiles, connectorConfig } = get();
    if (!connectorConfig.enableClustering) {
      return Object.keys(nodes).map(id => [id]);
    }
    return detectClusters(nodes, edges, profiles, connectorConfig.clusterThreshold);
  },
});
