/**
 * UI Store - Preferences Slice
 *
 * User preferences: language, theme, units, grid, drawing plane.
 */

import type { SliceCreator, PreferencesActions, AppTheme, DrawPlane, Language } from '../types';
import type { UnitSystem } from '../../../utils/units';
import { getTranslations } from '../../../locales';
import { LANGUAGE_STORAGE_KEY, UNIT_SYSTEM_STORAGE_KEY } from '../initialState';

export const createPreferencesSlice: SliceCreator<PreferencesActions> = (set, get) => ({
  setLanguage: (lang: Language) => {
    set(() => ({ language: lang }));
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  },

  setTheme: (theme: AppTheme) => {
    set(() => ({ theme }));
  },

  toggleTheme: () => {
    set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' }));
  },

  t: () => {
    return getTranslations(get().language);
  },

  setUnitSystem: (system: UnitSystem) => {
    set(() => ({ unitSystem: system }));
    localStorage.setItem(UNIT_SYSTEM_STORAGE_KEY, system);
  },

  toggleUnitSystem: () => {
    const newSystem = get().unitSystem === 'metric' ? 'imperial' : 'metric';
    set(() => ({ unitSystem: newSystem }));
    localStorage.setItem(UNIT_SYSTEM_STORAGE_KEY, newSystem);
  },

  setGridSnap: (snap: number) => {
    set(() => ({ gridSnap: snap }));
  },

  toggleGrid: () => {
    set((state) => ({ showGrid: !state.showGrid }));
  },

  setDrawPlane: (plane: DrawPlane) => {
    set(() => ({ drawPlane: plane }));
  },

  cyclePlane: () => {
    set((state) => {
      const planes: DrawPlane[] = ['XZ', 'XY', 'YZ'];
      const currentIndex = planes.indexOf(state.drawPlane);
      const nextIndex = (currentIndex + 1) % planes.length;
      return { drawPlane: planes[nextIndex] };
    });
  },
});
