/**
 * NodePrint App
 *
 * Main application component with Engine API integration.
 */

import { useEffect } from 'react';
import { Layout } from './components/layout/Layout';
import { Viewport } from './components/viewport/Viewport';
import { StudioMode } from './components/studio';
import { TaskWidget } from './components/dev/TaskWidget';
import { useProjectStore, useUIStore } from './stores';

const isDev = import.meta.env.DEV;

export function App() {
  const loadProfiles = useProjectStore((s) => s.loadProfiles);
  const profilesLoaded = useProjectStore((s) => s.profilesLoaded);
  const activeModule = useUIStore((s) => s.activeModule);

  // Load profiles from Engine KB on startup
  useEffect(() => {
    if (!profilesLoaded) {
      loadProfiles();
    }
  }, [loadProfiles, profilesLoaded]);

  return (
    <>
      {isDev && <TaskWidget />}
      <Layout>
        {activeModule === 'studio' ? <StudioMode /> : <Viewport />}
      </Layout>
    </>
  );
}
