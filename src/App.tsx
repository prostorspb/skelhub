/**
 * NodePrint App
 *
 * Main application component with Engine API integration.
 */

import { useEffect, type ReactNode } from 'react';
import { Layout } from './components/layout/Layout';
import { Viewport } from './components/viewport/Viewport';
import { StudioMode } from './components/studio';
import { HomeScreen } from './components/home';
import { CreateScreen } from './components/create';
import { PreviewScreen } from './components/preview';
import { AdminPanel } from './components/admin';
import { TaskWidget } from './components/dev/TaskWidget';
import { useProjectStore } from './stores/projectStore';
import { useUIStore } from './stores/uiStore';
import { useProjectsStore } from './stores/projectsStore';
import { useProjectAutoPersist } from './hooks';
import { initTestBridge } from './utils';
import { getFlag } from './config/featureFlags';
import { EngineProvider } from '@nodeprint/engine';

const isDev = import.meta.env.DEV;

// Check admin route synchronously (before component renders)
const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

// Initialize Test Bridge for automated testing (dev mode only)
initTestBridge();

/**
 * Engine Provider Wrapper
 *
 * Conditionally wraps children in EngineProvider when feature flag is enabled.
 * Passes external app stores to enable gradual migration.
 */
function EngineProviderWrapper({ children }: { children: ReactNode }) {
  if (!getFlag('USE_ENGINE_PROVIDER')) {
    return <>{children}</>;
  }

  // Pass external stores to EngineProvider
  // This allows engine components to use app stores while maintaining compatibility
  return (
    <EngineProvider projectStore={useProjectStore} uiStore={useUIStore}>
      {children}
    </EngineProvider>
  );
}

// Admin App - separate component without main app hooks
function AdminApp() {
  return <AdminPanel />;
}

// Main App - full application with all hooks
function MainApp() {
  const loadProfiles = useProjectStore((s) => s.loadProfiles);
  const profilesLoaded = useProjectStore((s) => s.profilesLoaded);
  const profiles = useProjectStore((s) => s.profiles);
  const activeModule = useUIStore((s) => s.activeModule);
  const activeProfileId = useUIStore((s) => s.activeProfileId);
  const setActiveProfileId = useUIStore((s) => s.setActiveProfileId);
  const previewShareId = useUIStore((s) => s.previewShareId);
  const goToPreview = useUIStore((s) => s.goToPreview);

  // Projects store initialization
  const initializeProjects = useProjectsStore((s) => s.initialize);

  // Auto-persist hook for project state
  useProjectAutoPersist();

  // Initialize projects store on startup
  useEffect(() => {
    initializeProjects();
  }, [initializeProjects]);

  const importProjectState = useProjectStore((s) => s.importProjectState);
  const setActiveModule = useUIStore((s) => s.setActiveModule);

  // Handle URL routing for preview mode and data import
  useEffect(() => {
    const path = window.location.pathname;

    // Handle /preview/{shareId} - existing projects
    const previewMatch = path.match(/^\/preview\/([a-zA-Z0-9_-]+)$/);
    if (previewMatch) {
      const shareId = previewMatch[1];
      goToPreview(shareId);
      return;
    }

    // Handle /p/{shareId} - public projects from Supabase
    const publicMatch = path.match(/^\/p\/([a-zA-Z0-9]+)$/);
    if (publicMatch) {
      const shareId = publicMatch[1];
      loadPublicProject(shareId);
      return;
    }

    async function loadPublicProject(shareId: string) {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !supabaseKey) {
        console.error('Supabase not configured');
        return;
      }

      try {
        // Load from unified projects table (public projects have is_public=true)
        const response = await fetch(
          `${supabaseUrl}/rest/v1/projects?share_id=eq.${shareId}&is_public=eq.true&select=data`,
          {
            headers: {
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
            },
          }
        );

        if (!response.ok) throw new Error('Failed to fetch project');

        const results = await response.json();
        if (results.length === 0) {
          console.error('Project not found');
          return;
        }

        const projectData = results[0].data;
        console.log('Loaded public project:', projectData);
        importProjectState(projectData);
        setActiveModule('frame');
        window.history.replaceState({}, '', '/');
      } catch (e) {
        console.error('Failed to load public project:', e);
      }
    }

    // Handle file URL parameter: ?file={path_to_json}
    const params = new URLSearchParams(window.location.search);
    const fileParam = params.get('file');
    if (fileParam) {
      loadProjectFromFile(fileParam);
      return;
    }

    async function loadProjectFromFile(filePath: string) {
      try {
        const response = await fetch(filePath);
        if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`);
        const projectData = await response.json();
        console.log('Loaded project from file:', projectData.name || filePath);
        console.log('Nodes:', Object.keys(projectData.nodes || {}).length);
        console.log('Edges:', Object.keys(projectData.edges || {}).length);
        importProjectState(projectData);
        setActiveModule('frame');
        window.history.replaceState({}, '', '/');
      } catch (e) {
        console.error('Failed to load project from file:', e);
      }
    }

    // Handle data URL parameter: ?data={url_safe_base64_json}
    const dataParam = params.get('data');
    if (dataParam) {
      try {
        // Convert URL-safe base64 back to standard base64
        let base64 = dataParam.replace(/-/g, '+').replace(/_/g, '/');
        // Add padding if needed
        while (base64.length % 4) base64 += '=';

        // Decode base64 with UTF-8 support
        const binaryString = atob(base64);
        const bytes = Uint8Array.from(binaryString, c => c.charCodeAt(0));
        const json = new TextDecoder('utf-8').decode(bytes);
        const projectData = JSON.parse(json);
        console.log('Importing project from URL:', projectData);
        console.log('Nodes:', Object.keys(projectData.nodes || {}).length);
        console.log('Edges:', Object.keys(projectData.edges || {}).length);
        importProjectState(projectData);
        setActiveModule('frame');
        // Clear URL parameter after short delay to ensure state is set
        setTimeout(() => {
          window.history.replaceState({}, '', window.location.pathname);
        }, 100);
      } catch (e) {
        console.error('Failed to import project from URL:', e);
      }
    }
  }, [goToPreview, importProjectState, setActiveModule]);

  // Load profiles from Engine KB on startup
  useEffect(() => {
    if (!profilesLoaded) {
      loadProfiles();
    }
  }, [loadProfiles, profilesLoaded]);

  // Set default active profile when profiles are loaded
  useEffect(() => {
    if (profilesLoaded && !activeProfileId) {
      const profileList = Object.values(profiles);
      if (profileList.length > 0) {
        // Prefer "straw_6" as default, otherwise first profile
        const defaultProfile = profileList.find(p => p.id === 'straw_6') || profileList[0];
        setActiveProfileId(defaultProfile.id);
      }
    }
  }, [profilesLoaded, profiles, activeProfileId, setActiveProfileId]);

  // Render content based on active module
  const renderContent = () => {
    switch (activeModule) {
      case 'home':
        return <HomeScreen />;
      case 'create':
        return <CreateScreen />;
      case 'assembly':
        return <StudioMode />;
      case 'preview':
        // If we have a share ID, show the preview screen
        if (previewShareId) {
          return <PreviewScreen shareId={previewShareId} />;
        }
        // Otherwise show studio mode for "Preview" tab in toolbar
        return <StudioMode />;
      default:
        return <Viewport />;
    }
  };

  return (
    <>
      {isDev && <TaskWidget />}
      <Layout>
        {renderContent()}
      </Layout>
    </>
  );
}

// Export the appropriate app based on route
export function App() {
  if (isAdminRoute) {
    return <AdminApp />;
  }
  return (
    <EngineProviderWrapper>
      <MainApp />
    </EngineProviderWrapper>
  );
}
