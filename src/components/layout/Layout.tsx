/**
 * Layout Component
 *
 * Main application shell - clean viewport without sidebar.
 * Glassmorphism UI floating over the 3D scene.
 */

import { ReactNode, useEffect } from 'react';
import { TopToolbar } from './TopToolbar';
import { CommandBar } from './CommandBar';
import { QuickToolbar } from './QuickToolbar';
import { StatusBar } from './StatusBar';
import { BuilderContextPanel } from './BuilderContextPanel';
import { ContextRibbon } from '../ribbon';
import { SkeletonPanel } from '../panels';
import { ConstraintTool } from '../viewport/ConstraintTool';
import { AuthModal } from '../auth';
import { AccountModal } from '../account';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores';

interface LayoutProps {
  children?: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const initialize = useAuthStore((s) => s.initialize);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const activeModule = useUIStore((s) => s.activeModule);

  // Initialize auth on mount
  useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [initialize, isInitialized]);

  // Home and Create screens have simplified UI (only top toolbar with mode switcher)
  const isFullScreenModule = activeModule === 'home' || activeModule === 'create';

  return (
    <div className="w-full h-screen relative bg-slate-100 overflow-hidden font-sans select-none">
      {/* 3D Viewport or Full-screen module - full screen */}
      <div className="absolute inset-0 z-0">{children}</div>

      {/* UI Layer - floating panels */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Top Toolbar - always visible */}
        <TopToolbar />

        {/* Additional UI only in non-fullscreen modules */}
        {!isFullScreenModule && (
          <>
            {/* Builder Context Panel (appears when element selected in Builder mode) */}
            {activeModule === 'builder' && <BuilderContextPanel />}

            {/* Context Ribbon (templates, only in Frame mode) */}
            {activeModule === 'frame' && <ContextRibbon />}

            {/* Skeleton Panel (right side, only in Frame mode) */}
            {activeModule === 'frame' && (
              <div className="absolute top-20 right-4 w-72 pointer-events-auto">
                <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
                  <SkeletonPanel />
                </div>
              </div>
            )}

            {/* Command Bar (bottom center) - hide in Assembly/Preview modes */}
            {activeModule !== 'assembly' && activeModule !== 'preview' && <CommandBar />}

            {/* Status Bar (bottom) */}
            <StatusBar />
          </>
        )}
      </div>

      {/* Auth Modals */}
      <AuthModal />
      <AccountModal />

      {/* Quick Toolbar - rendered at root level for proper event handling */}
      {activeModule === 'frame' && <QuickToolbar />}

      {/* Constraint Tool - rendered at root level for proper z-index */}
      <ConstraintTool />
    </div>
  );
}
