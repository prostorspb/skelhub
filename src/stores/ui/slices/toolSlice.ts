/**
 * UI Store - Tool Slice
 *
 * Tool selection actions.
 */

import type { SliceCreator, ToolActions, ToolType } from '../types';

export const createToolSlice: SliceCreator<ToolActions> = (set, get) => ({
  setTool: (tool: ToolType) => {
    set(() => ({
      activeTool: tool,
      selection: tool === 'draw' ? get().selection : null,
      highlightedNodeIds: [],
      focusTarget: null,
    }));
  },
});
