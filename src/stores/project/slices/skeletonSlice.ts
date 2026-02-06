/**
 * Project Store - Skeleton Slice
 *
 * Dual skeleton architecture operations (spine-ribs generation).
 */

import type { SliceCreator, SkeletonActions, FrameType, SkeletonConfig } from '../types';
import {
  generateSpineRibsSkeleton,
  clearSkeletonElements,
  getSkeletonStats,
} from '../../../services';

export const createSkeletonSlice: SliceCreator<SkeletonActions> = (set, get) => ({
  setFrameType: (frameType: FrameType) => {
    set(() => ({ frameType }));
  },

  updateSkeletonConfig: (config: Partial<SkeletonConfig>) => {
    set((state) => ({
      skeletonConfig: { ...state.skeletonConfig, ...config },
    }));
  },

  generateSkeleton: () => {
    const state = get();
    const { nodes, profiles, customProfiles, skeletonConfig, frameType } = state;

    if (frameType !== 'hybrid') {
      set(() => ({ lastError: 'Skeleton generation only available in hybrid mode' }));
      return null;
    }

    const shellNodes = Object.values(nodes).filter(
      (n) => !n.layer || n.layer === 'shell'
    );

    if (shellNodes.length < 3) {
      set(() => ({ lastError: 'Need at least 3 shell nodes to generate skeleton' }));
      return null;
    }

    const allProfiles = { ...profiles, ...customProfiles };
    const profileIds = Object.keys(allProfiles);
    const skeletonProfileId = skeletonConfig.skeletonProfileId || profileIds[0] || '';
    const bridgeProfileId = skeletonConfig.bridgeProfileId || profileIds[0] || '';

    if (!skeletonProfileId) {
      set(() => ({ lastError: 'No profiles available for skeleton generation' }));
      return null;
    }

    set(() => ({ isGeneratingSkeleton: true }));

    try {
      const result = generateSpineRibsSkeleton(
        shellNodes,
        skeletonConfig,
        skeletonProfileId,
        bridgeProfileId
      );

      if (result.skeletonNodes.length === 0) {
        set(() => ({ isGeneratingSkeleton: false, lastError: 'Structure too small for skeleton' }));
        return null;
      }

      set((s) => {
        const newNodes = { ...s.nodes };
        const newEdges = { ...s.edges };

        for (const node of result.skeletonNodes) {
          newNodes[node.id] = node;
        }

        for (const node of result.bridgeNodes) {
          newNodes[node.id] = node;
        }

        for (const edge of result.spineEdges) {
          newEdges[edge.id] = edge;
        }

        for (const edge of result.ribEdges) {
          newEdges[edge.id] = edge;
        }

        return {
          nodes: newNodes,
          edges: newEdges,
          isGeneratingSkeleton: false,
          lastError: null,
        };
      });

      return result;
    } catch (error) {
      console.error('Skeleton generation failed:', error);
      set(() => ({
        isGeneratingSkeleton: false,
        lastError: `Skeleton generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }));
      return null;
    }
  },

  clearSkeleton: () => {
    const { nodes, edges } = get();
    const { nodes: filteredNodes, edges: filteredEdges } = clearSkeletonElements(nodes, edges);

    set(() => ({
      nodes: filteredNodes,
      edges: filteredEdges,
    }));
  },

  getSkeletonStats: () => {
    const { nodes, edges } = get();
    return getSkeletonStats(nodes, edges);
  },
});
