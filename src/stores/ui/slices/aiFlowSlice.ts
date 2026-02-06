/**
 * UI Store - AI Flow Slice
 *
 * AI generation flow state.
 */

import type { SliceCreator, AIFlowActions, AIFlowStage, ClarificationQuestion } from '../types';
import { initialAIFlowState } from '../initialState';

export const createAIFlowSlice: SliceCreator<AIFlowActions> = (set, _get) => ({
  setAIFlowStage: (stage: AIFlowStage) => {
    set((state) => ({
      aiFlowState: { ...state.aiFlowState, stage },
    }));
  },

  setAIOriginalPrompt: (prompt: string) => {
    set((state) => ({
      aiFlowState: { ...state.aiFlowState, originalPrompt: prompt },
    }));
  },

  setAIClarifications: (clarifications: ClarificationQuestion[]) => {
    set((state) => ({
      aiFlowState: { ...state.aiFlowState, clarifications, stage: 'clarifying' },
    }));
  },

  submitClarifications: (answers: Record<string, string>) => {
    set((state) => ({
      aiFlowState: { ...state.aiFlowState, clarifiedAnswers: answers },
    }));
  },

  setAIError: (error: string | null) => {
    set((state) => ({
      aiFlowState: { ...state.aiFlowState, error, stage: 'idle' },
    }));
  },

  resetAIFlow: () => {
    set(() => ({ aiFlowState: initialAIFlowState }));
  },
});
