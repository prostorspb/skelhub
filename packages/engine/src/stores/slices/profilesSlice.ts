/**
 * Profiles Slice
 *
 * Manages rod profiles (materials).
 */

import type { StateCreator } from 'zustand';

export interface RodProfile {
  id: string;
  name: string;
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;
  wall_thickness?: number;
  sides?: number;
  color?: string;
}

export interface ProfilesSliceState {
  profiles: Record<string, RodProfile>;
  profilesLoaded: boolean;
}

export interface ProfilesSliceActions {
  addProfile: (profile: RodProfile) => void;
  updateProfile: (id: string, updates: Partial<RodProfile>) => void;
  deleteProfile: (id: string) => void;
  setProfiles: (profiles: Record<string, RodProfile>) => void;
  setProfilesLoaded: (loaded: boolean) => void;
}

export type ProfilesSlice = ProfilesSliceState & ProfilesSliceActions;

// Default profiles for standalone use
const defaultProfiles: Record<string, RodProfile> = {
  straw_6: {
    id: 'straw_6',
    name: 'Cocktail Straw',
    shape: 'round',
    form: 'tube',
    outer_diameter: 6,
    wall_thickness: 0.3,
    color: '#ff6b6b',
  },
  skewer_4: {
    id: 'skewer_4',
    name: 'Wooden Skewer',
    shape: 'round',
    form: 'solid',
    outer_diameter: 4,
    color: '#d4a574',
  },
  dowel_10: {
    id: 'dowel_10',
    name: 'Wooden Dowel',
    shape: 'round',
    form: 'solid',
    outer_diameter: 10,
    color: '#c4956a',
  },
};

const initialState: ProfilesSliceState = {
  profiles: defaultProfiles,
  profilesLoaded: true,
};

export const createProfilesSlice: StateCreator<
  ProfilesSlice,
  [],
  [],
  ProfilesSlice
> = (set) => ({
  ...initialState,

  addProfile: (profile: RodProfile) => {
    set((state) => ({
      profiles: { ...state.profiles, [profile.id]: profile },
    }));
  },

  updateProfile: (id: string, updates: Partial<RodProfile>) => {
    set((state) => ({
      profiles: {
        ...state.profiles,
        [id]: { ...state.profiles[id], ...updates },
      },
    }));
  },

  deleteProfile: (id: string) => {
    set((state) => {
      const newProfiles = { ...state.profiles };
      delete newProfiles[id];
      return { profiles: newProfiles };
    });
  },

  setProfiles: (profiles: Record<string, RodProfile>) => {
    set({ profiles, profilesLoaded: true });
  },

  setProfilesLoaded: (loaded: boolean) => {
    set({ profilesLoaded: loaded });
  },
});
