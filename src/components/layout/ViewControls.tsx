/**
 * View Controls
 *
 * Camera view preset buttons (Top, Front, Right, ISO).
 * Glassmorphism style.
 */

import { useUIStore, type CameraView } from '../../stores/uiStore';

export function ViewControls() {
  const requestView = useUIStore((s) => s.requestView);
  const t = useUIStore((s) => s.t);
  const T = t();

  const views: { id: CameraView; label: string }[] = [
    { id: 'top', label: T.views.top },
    { id: 'front', label: T.views.front },
    { id: 'right', label: T.views.right },
    { id: 'iso', label: T.views.iso },
  ];

  return (
    <div className="absolute right-6 bottom-6 flex flex-col gap-1 bg-white/90 backdrop-blur p-1.5 rounded-xl shadow-lg border border-slate-200 z-10 pointer-events-auto">
      <div className="grid grid-cols-2 gap-1">
        {views.map((view) => (
          <button
            key={view.id}
            onClick={() => requestView(view.id)}
            className="text-[9px] px-2.5 py-1.5 hover:bg-blue-600 hover:text-white bg-slate-50 rounded-lg border border-slate-100 font-black transition-all active:scale-95"
          >
            {view.label}
          </button>
        ))}
      </div>
    </div>
  );
}
