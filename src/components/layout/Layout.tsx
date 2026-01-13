/**
 * Layout Component
 *
 * Main application shell - clean viewport without sidebar.
 * Glassmorphism UI floating over the 3D scene.
 */

import { ReactNode } from 'react';
import { TopToolbar } from './TopToolbar';
import { CommandBar } from './CommandBar';
import { ContextRibbon } from '../ribbon';

interface LayoutProps {
  children?: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="w-full h-screen relative bg-slate-100 overflow-hidden font-sans select-none">
      {/* 3D Viewport - full screen */}
      <div className="absolute inset-0 z-0">{children}</div>

      {/* UI Layer - floating panels */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Top Toolbar */}
        <TopToolbar />

        {/* Context Ribbon (appears when element selected) */}
        <ContextRibbon />

        {/* Command Bar (bottom center) */}
        <CommandBar />
      </div>
    </div>
  );
}
