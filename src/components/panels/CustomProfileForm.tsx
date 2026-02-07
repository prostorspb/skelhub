/**
 * Custom Profile Form Component
 *
 * Inline form for creating custom rod profiles.
 */

import { useState } from 'react';
import { X, Plus, Circle, Square, Hexagon } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { getUnitLabel, getDimensionPlaceholder } from '../../utils/units';
import type { RodProfile } from '../../types';

interface CustomProfileFormProps {
  onClose: () => void;
  onCreated?: (profileId: string) => void;
}

type Shape = 'round' | 'square' | 'polygon';
type Form = 'tube' | 'solid';

export function CustomProfileForm({ onClose, onCreated }: CustomProfileFormProps) {
  const language = useUIStore((s) => s.language);
  const unitSystem = useUIStore((s) => s.unitSystem);
  const addCustomProfile = useProjectStore((s) => s.addCustomProfile);

  // Get unit label for display
  const unitLabel = getUnitLabel(unitSystem);

  const [name, setName] = useState('');
  const [shape, setShape] = useState<Shape>('round');
  const [form, setForm] = useState<Form>('solid');
  const [outerDiameter, setOuterDiameter] = useState(6);
  const [wallThickness, setWallThickness] = useState(1);
  const [sides, setSides] = useState(6);
  const [color, setColor] = useState('#4169E1');
  const [insertionDepth, setInsertionDepth] = useState(10);

  const isRu = language === 'ru';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) return;

    const profile: Omit<RodProfile, 'id'> = {
      name: name.trim(),
      shape,
      form,
      outer_diameter: outerDiameter,
      wall_thickness: form === 'tube' ? wallThickness : undefined,
      sides: shape === 'polygon' ? sides : undefined,
      color,
      max_stock_length: 1000,
      typical_stock_lengths: [500, 1000],
      default_insertion_depth: insertionDepth,
      default_connection_type: form === 'tube' ? 'peg' : 'sleeve',
    };

    const id = addCustomProfile(profile);
    onCreated?.(id);
    onClose();
  };

  const shapeOptions: { value: Shape; icon: typeof Circle; label: string }[] = [
    { value: 'round', icon: Circle, label: isRu ? 'Круг' : 'Round' },
    { value: 'square', icon: Square, label: isRu ? 'Квадрат' : 'Square' },
    { value: 'polygon', icon: Hexagon, label: isRu ? 'Многоугольник' : 'Polygon' },
  ];

  return (
    <div className="bg-slate-800/80 rounded-lg p-3 border border-slate-600/50">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold uppercase text-slate-400">
          {isRu ? 'Новый профиль' : 'New Profile'}
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-700 text-slate-500 hover:text-slate-300 transition-colors"
        >
          <X size={14} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Name */}
        <div>
          <label className="text-[10px] text-slate-500 uppercase block mb-1">
            {isRu ? 'Название' : 'Name'}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isRu ? 'Мой профиль' : 'My Profile'}
            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-primary-500"
            required
          />
        </div>

        {/* Shape */}
        <div>
          <label className="text-[10px] text-slate-500 uppercase block mb-1">
            {isRu ? 'Сечение' : 'Shape'}
          </label>
          <div className="flex gap-1">
            {shapeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setShape(opt.value)}
                className={`
                  flex-1 flex items-center justify-center gap-1 py-1.5 rounded text-[10px] transition-colors
                  ${shape === opt.value
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }
                `}
              >
                <opt.icon size={12} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Polygon sides */}
        {shape === 'polygon' && (
          <div>
            <label className="text-[10px] text-slate-500 uppercase block mb-1">
              {isRu ? 'Граней' : 'Sides'}
            </label>
            <input
              type="number"
              value={sides}
              onChange={(e) => setSides(Math.max(3, parseInt(e.target.value) || 3))}
              min={3}
              max={12}
              className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 focus:outline-none focus:border-primary-500"
            />
          </div>
        )}

        {/* Form (tube/solid) */}
        <div>
          <label className="text-[10px] text-slate-500 uppercase block mb-1">
            {isRu ? 'Тип' : 'Form'}
          </label>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setForm('solid')}
              className={`
                flex-1 py-1.5 rounded text-[10px] transition-colors
                ${form === 'solid'
                  ? 'bg-primary-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                }
              `}
            >
              {isRu ? 'Сплошной' : 'Solid'}
            </button>
            <button
              type="button"
              onClick={() => setForm('tube')}
              className={`
                flex-1 py-1.5 rounded text-[10px] transition-colors
                ${form === 'tube'
                  ? 'bg-primary-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                }
              `}
            >
              {isRu ? 'Труба' : 'Tube'}
            </button>
          </div>
        </div>

        {/* Diameter and Wall */}
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="text-[10px] text-slate-500 uppercase block mb-1">
              {isRu ? `Диаметр (${unitLabel})` : `Diameter (${unitLabel})`}
            </label>
            <input
              type="number"
              value={outerDiameter}
              onChange={(e) => setOuterDiameter(Math.max(1, parseFloat(e.target.value) || 1))}
              min={1}
              max={100}
              step={0.1}
              placeholder={getDimensionPlaceholder(unitSystem)}
              className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 focus:outline-none focus:border-primary-500"
            />
          </div>
          {form === 'tube' && (
            <div className="flex-1">
              <label className="text-[10px] text-slate-500 uppercase block mb-1">
                {isRu ? `Стенка (${unitLabel})` : `Wall (${unitLabel})`}
              </label>
              <input
                type="number"
                value={wallThickness}
                onChange={(e) => setWallThickness(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                min={0.1}
                max={outerDiameter / 2}
                step={0.1}
                className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 focus:outline-none focus:border-primary-500"
              />
            </div>
          )}
        </div>

        {/* Insertion Depth */}
        <div>
          <label className="text-[10px] text-slate-500 uppercase block mb-1">
            {isRu ? `Глубина посадки (${unitLabel})` : `Insertion Depth (${unitLabel})`}
          </label>
          <input
            type="number"
            value={insertionDepth}
            onChange={(e) => setInsertionDepth(Math.max(1, parseFloat(e.target.value) || 1))}
            min={1}
            max={100}
            className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 focus:outline-none focus:border-primary-500"
          />
        </div>

        {/* Color */}
        <div>
          <label className="text-[10px] text-slate-500 uppercase block mb-1">
            {isRu ? 'Цвет' : 'Color'}
          </label>
          <div className="flex gap-2 items-center">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border-0"
            />
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="flex-1 px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 focus:outline-none focus:border-primary-500 font-mono"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded text-xs font-bold text-slate-400 bg-slate-700 hover:bg-slate-600 transition-colors"
          >
            {isRu ? 'ОТМЕНА' : 'CANCEL'}
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="flex-1 py-2 rounded text-xs font-bold text-white bg-primary-600 hover:bg-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1"
          >
            <Plus size={12} />
            {isRu ? 'СОЗДАТЬ' : 'CREATE'}
          </button>
        </div>
      </form>
    </div>
  );
}
