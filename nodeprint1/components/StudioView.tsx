import React, { useMemo } from 'react';
import { useStore } from '../store';
import { Printer, FileDown } from 'lucide-react';
import * as THREE from 'three';

const SketchFont = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap');
    
    .font-sketch {
      font-family: 'Patrick Hand', cursive, sans-serif;
    }

    .sketch-box {
      background: white;
      border: 2px solid #333;
      border-radius: 2px 255px 3px 25px / 255px 5px 225px 3px;
      box-shadow: 2px 3px 5px rgba(0,0,0,0.1);
    }

    .sketch-btn {
      transition: all 0.1s ease;
      border: 2px solid #333;
      border-radius: 12px;
      background: #fff;
      box-shadow: 0 4px 0 #333;
      transform: translateY(0);
    }
    .sketch-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 0 #333;
    }
    .sketch-btn:active {
      transform: translateY(2px);
      box-shadow: 0 0 0 #333;
    }
  `}</style>
);

const StudioView: React.FC = () => {
  const nodes = useStore(state => state.nodes);
  const edges = useStore(state => state.edges);
  const { t } = useStore();

  // --- STATS CALCULATION (Duplicated from StudioScene for now) ---
  const connectorStats = useMemo(() => {
    const stats: Record<number, number> = {};
    const nodeIds = Object.keys(nodes);

    nodeIds.forEach(nodeId => {
      const valence = Object.values(edges).filter(e => e.fromNode === nodeId || e.toNode === nodeId).length;
      if (valence > 0) {
        stats[valence] = (stats[valence] || 0) + 1;
      }
    });

    return Object.entries(stats)
      .map(([valence, count]) => ({ valence: parseInt(valence), count }))
      .sort((a, b) => a.valence - b.valence);
  }, [nodes, edges]);

  const edgeStats = useMemo(() => {
    const stats: Record<string, { length: number, count: number }> = {};
    Object.values(edges).forEach(edge => {
      const n1 = nodes[edge.fromNode];
      const n2 = nodes[edge.toNode];
      if (n1 && n2) {
        const p1 = new THREE.Vector3(...n1.position);
        const p2 = new THREE.Vector3(...n2.position);
        const len = Math.round(p1.distanceTo(p2));
        const key = `len-${len}`;
        if (!stats[key]) stats[key] = { length: len, count: 0 };
        stats[key].count++;
      }
    });
    return Object.values(stats).sort((a, b) => a.length - b.length);
  }, [nodes, edges]);

  // --- HANDLERS ---
  const handlePrint = () => {
    window.print();
  };

  const handleCreateSTL = () => {
    // This would trigger the actual export logic
    // For now we just alert
    alert('STL Export started...');
  };

  return (
    <div className="absolute inset-0 pointer-events-none p-8 flex flex-col justify-end pb-24 font-sketch text-slate-800">
      <SketchFont />

              className="sketch-btn flex-1 bg-white hover:bg-slate-50 py-2 px-4 flex items-center justify-center gap-2 font-bold text-lg leading-tight"
            >
              <FileDown size={18} />
              Создать STL
            </button>
            <button
              onClick={handlePrint}
              className="sketch-btn flex-1 bg-white hover:bg-slate-50 py-2 px-4 flex items-center justify-center gap-2 font-bold text-lg leading-tight"
            >
              <Printer size={18} />
              Печать
            </button>
          </div >
        </div >

      </div >
    </div >
  );
};

export default StudioView;
