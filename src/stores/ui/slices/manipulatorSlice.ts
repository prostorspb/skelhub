/**
 * UI Store - Manipulator Slice
 *
 * Manipulator hover state (blocks GroundPlane clicks).
 */

import type { SliceCreator, ManipulatorActions } from '../types';

export const createManipulatorSlice: SliceCreator<ManipulatorActions> = (set, _get) => ({
  setManipulatorHovered: (hovered: boolean) => {
    set(() => ({ isManipulatorHovered: hovered }));
  },
});
