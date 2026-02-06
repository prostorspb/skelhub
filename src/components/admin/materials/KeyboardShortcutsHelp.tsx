/**
 * Keyboard Shortcuts Help Modal
 *
 * Shows available keyboard shortcuts for materials admin.
 */

import { Modal } from './Modal';

export interface KeyboardShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsHelp({ isOpen, onClose }: KeyboardShortcutsHelpProps) {
  const shortcuts = [
    { category: 'Navigation', items: [
      { keys: ['1'], desc: 'Go to Profiles' },
      { keys: ['2'], desc: 'Go to Materials' },
      { keys: ['3'], desc: 'Go to Domains' },
      { keys: ['4'], desc: 'Go to Presets' },
      { keys: ['5'], desc: 'Go to Products' },
    ]},
    { category: 'Actions', items: [
      { keys: ['R'], desc: 'Refresh catalog' },
      { keys: ['N'], desc: 'New Profile' },
      { keys: ['M'], desc: 'New Material' },
      { keys: ['D'], desc: 'New Domain' },
      { keys: ['P'], desc: 'New Preset' },
    ]},
    { category: 'General', items: [
      { keys: ['Esc'], desc: 'Close modal / Cancel' },
      { keys: ['?'], desc: 'Show this help' },
    ]},
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Keyboard Shortcuts">
      <div className="space-y-4">
        {shortcuts.map((group) => (
          <div key={group.category}>
            <h4 className="text-sm font-medium text-slate-500 mb-2">{group.category}</h4>
            <div className="space-y-1.5">
              {group.items.map((shortcut, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">{shortcut.desc}</span>
                  <div className="flex gap-1">
                    {shortcut.keys.map((key, i) => (
                      <kbd
                        key={i}
                        className="px-2 py-1 text-xs font-mono bg-slate-100 border border-slate-300 rounded shadow-sm"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="text-xs text-slate-400 pt-2 border-t border-slate-200">
          Press <kbd className="px-1.5 py-0.5 text-xs bg-slate-100 border border-slate-300 rounded">?</kbd> anytime to show this help
        </p>
      </div>
    </Modal>
  );
}
