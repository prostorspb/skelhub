/**
 * UI Store - Generation Slice
 *
 * Thingi10K generation session state.
 */

import type { SliceCreator, GenerationActions, GenerationStage } from '../types';

export const createGenerationSlice: SliceCreator<GenerationActions> = (set, get) => ({
  startGeneration: (query: string) => {
    set(() => ({
      generationSession: {
        query,
        originalQuery: query,
        refinements: [],
        allResults: [],
        currentIndex: 0,
        rejectedIds: [],
        stage: 'generating',
        error: null,
        totalAvailable: 0,
      },
    }));
  },

  setGenerationResults: (results: Array<{ fileId: string; score: number; name?: string }>) => {
    set((state) => {
      if (!state.generationSession) return state;
      return {
        generationSession: {
          ...state.generationSession,
          allResults: results,
          totalAvailable: results.length,
          stage: 'ready' as GenerationStage,
        },
      };
    });
  },

  setGenerationStage: (stage: GenerationStage) => {
    set((state) => {
      if (!state.generationSession) return state;
      return {
        generationSession: {
          ...state.generationSession,
          stage,
        },
      };
    });
  },

  setGenerationError: (error: string | null) => {
    set((state) => {
      if (!state.generationSession) return state;
      return {
        generationSession: {
          ...state.generationSession,
          error,
          stage: error ? 'error' as GenerationStage : state.generationSession.stage,
        },
      };
    });
  },

  rejectCurrentAndNext: () => {
    const state = get();
    if (!state.generationSession) return null;

    const { allResults, currentIndex, rejectedIds } = state.generationSession;

    // Add current to rejected
    const current = allResults[currentIndex];
    if (current) {
      const newRejected = [...rejectedIds, current.fileId];

      // Find next non-rejected result
      let nextIndex = currentIndex + 1;
      while (nextIndex < allResults.length) {
        if (!newRejected.includes(allResults[nextIndex].fileId)) {
          break;
        }
        nextIndex++;
      }

      // Check if we have more results
      if (nextIndex >= allResults.length) {
        // No more results
        set(() => ({
          generationSession: {
            ...state.generationSession!,
            rejectedIds: newRejected,
            error: 'No more variants available',
            stage: 'error' as GenerationStage,
          },
        }));
        return null;
      }

      set(() => ({
        generationSession: {
          ...state.generationSession!,
          rejectedIds: newRejected,
          currentIndex: nextIndex,
          stage: 'generating' as GenerationStage,
        },
      }));

      return allResults[nextIndex].fileId;
    }

    return null;
  },

  addRefinement: (text: string) => {
    set((state) => {
      if (!state.generationSession) return state;
      const refinements = [...state.generationSession.refinements, text];
      const query = `${state.generationSession.originalQuery} ${refinements.join(' ')}`;
      return {
        generationSession: {
          ...state.generationSession,
          query,
          refinements,
          stage: 'refining' as GenerationStage,
        },
      };
    });
  },

  acceptGeneration: () => {
    set(() => ({ generationSession: null }));
  },

  cancelGeneration: () => {
    set(() => ({ generationSession: null }));
  },

  getCurrentResult: () => {
    const state = get();
    if (!state.generationSession) return null;
    const { allResults, currentIndex, rejectedIds } = state.generationSession;
    const result = allResults[currentIndex];
    if (result && !rejectedIds.includes(result.fileId)) {
      return result;
    }
    return null;
  },
});
