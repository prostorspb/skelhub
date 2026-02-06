/**
 * UI Store - Shape Tool Slice
 *
 * Shape tool options: polygon sides, rectangle settings.
 */

import type { SliceCreator, ShapeToolActions } from '../types';

export const createShapeToolSlice: SliceCreator<ShapeToolActions> = (set, _get) => ({
  setPolygonSides: (sides: number) => {
    set(() => ({ polygonSides: Math.max(3, Math.min(12, sides)) }));
  },

  setRectangleIncludeDiagonals: (include: boolean) => {
    set(() => ({ rectangleIncludeDiagonals: include }));
  },

  setRectangleIncludeCenter: (include: boolean) => {
    set(() => ({ rectangleIncludeCenter: include }));
  },

  toggleShapeFromCenter: () => {
    set((state) => ({ shapeFromCenter: !state.shapeFromCenter }));
  },

  setShapeFromCenter: (fromCenter: boolean) => {
    set(() => ({ shapeFromCenter: fromCenter }));
  },
});
