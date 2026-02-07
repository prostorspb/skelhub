/**
 * Profile Grid
 *
 * Grid display of profile cards.
 */

import type { Profile } from '../../types/materials';
import { ProfileCard } from './ProfileCard';

interface ProfileGridProps {
  profiles: Profile[];
}

export function ProfileGrid({ profiles }: ProfileGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {profiles.map((profile) => (
        <ProfileCard key={profile.id} profile={profile} />
      ))}
    </div>
  );
}
