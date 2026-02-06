/**
 * UI Store - Camera Slice
 *
 * Camera view and zoom control.
 */

import type { SliceCreator, CameraActions, CameraView, ZoomDirection } from '../types';

export const createCameraSlice: SliceCreator<CameraActions> = (set, _get) => ({
  requestView: (view: CameraView) => {
    set(() => ({ requestedView: view }));
  },

  clearViewRequest: () => {
    set(() => ({ requestedView: null }));
  },

  requestZoom: (direction: ZoomDirection) => {
    set(() => ({ zoomRequest: direction }));
  },

  clearZoomRequest: () => {
    set(() => ({ zoomRequest: null }));
  },

  requestFocusOnSelection: () => {
    set(() => ({ focusRequest: true }));
  },

  clearFocusRequest: () => {
    set(() => ({ focusRequest: false }));
  },
});
