/**
 * UI Store - Profile UI Slice
 *
 * Profile favorites and custom profile form.
 */

import type { SliceCreator, ProfileUiActions } from '../types';

export const createProfileUiSlice: SliceCreator<ProfileUiActions> = (set, get) => ({
  setActiveProfileId: (profileId: string | null) => {
    set(() => ({ activeProfileId: profileId }));
  },

  toggleFavorite: (profileId: string) => {
    set((state) => {
      const ids = state.favoriteProfileIds;
      const index = ids.indexOf(profileId);
      if (index === -1) {
        return { favoriteProfileIds: [...ids, profileId] };
      } else {
        return { favoriteProfileIds: ids.filter((id) => id !== profileId) };
      }
    });
  },

  isFavorite: (profileId: string) => {
    return get().favoriteProfileIds.includes(profileId);
  },

  openCustomProfileForm: () => {
    set(() => ({ isCustomProfileFormOpen: true }));
  },

  closeCustomProfileForm: () => {
    set(() => ({ isCustomProfileFormOpen: false }));
  },
});
