/**
 * PDF Assembly Guide Generator
 *
 * Generates PDF document with:
 * - Project summary
 * - Parts specification (connectors, rods)
 * - 3D schema with node IDs
 * - Printing tips
 */

import { jsPDF } from 'jspdf';
import * as THREE from 'three';
import type { Node, Edge, RodProfile } from '../../types';

// ============================================
// Types
// ============================================

export type ExportMode = 'miniFrame' | 'labeledPlatforms';

export interface ConnectorStats {
  total: number;
  byValence: Record<number, number>;
}

export interface PDFGeneratorOptions {
  projectName: string;
  exportMode: ExportMode;
  language: string;
}

// ============================================
// Main Generator
// ============================================

/**
 * Generate assembly PDF document.
 */
export async function generateAssemblyPDF(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  options: PDFGeneratorOptions
): Promise<Blob> {
  const { projectName, exportMode, language } = options;
  // Only en and ru have translations, fallback to English for other languages
  const t = language === 'ru' ? translations.ru : translations.en;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Calculate stats
  const connectorStats = calculateConnectorStats(nodes, edges);
  const rodStats = calculateRodStats(nodes, edges, profiles);

  // Page 1: Title page
  addTitlePage(doc, projectName, exportMode, connectorStats, rodStats, t);

  // Page 2: Parts specification
  doc.addPage();
  addPartsSpecification(doc, connectorStats, rodStats, profiles, t);

  // Page 3: Schema (3D render)
  doc.addPage();
  const schemaImage = await render3DSchema(nodes, edges);
  addSchemaPage(doc, schemaImage, t);

  // Page 4: Printing tips
  doc.addPage();
  addPrintingTips(doc, exportMode, t);

  return doc.output('blob');
}

// ============================================
// Page Generators
// ============================================

function addTitlePage(
  doc: jsPDF,
  projectName: string,
  exportMode: ExportMode,
  connectorStats: ConnectorStats,
  rodStats: { total: number; totalLength: number },
  t: typeof translations.en
) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Title
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.text(projectName, pageWidth / 2, 40, { align: 'center' });

  // Subtitle
  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.text(t.assemblyGuide, pageWidth / 2, 52, { align: 'center' });

  // Export mode badge
  doc.setFontSize(10);
  doc.setFillColor(59, 130, 246);  // Blue
  doc.roundedRect(pageWidth / 2 - 30, 58, 60, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(
    exportMode === 'miniFrame' ? 'Mini-Frame' : 'Labeled Platforms',
    pageWidth / 2,
    63.5,
    { align: 'center' }
  );
  doc.setTextColor(0, 0, 0);

  // Stats boxes
  const boxY = 90;
  const boxWidth = 50;
  const boxGap = 15;
  const startX = (pageWidth - (boxWidth * 3 + boxGap * 2)) / 2;

  // Connectors box
  drawStatBox(doc, startX, boxY, boxWidth, connectorStats.total.toString(), t.connectors);

  // Rods box
  drawStatBox(doc, startX + boxWidth + boxGap, boxY, boxWidth, rodStats.total.toString(), t.rods);

  // Total length box
  const lengthStr = (rodStats.totalLength / 1000).toFixed(2) + 'm';
  drawStatBox(doc, startX + (boxWidth + boxGap) * 2, boxY, boxWidth, lengthStr, t.totalLength);

  // Generation date
  doc.setFontSize(10);
  doc.setTextColor(128, 128, 128);
  doc.text(`${t.generated}: ${new Date().toLocaleDateString()}`, pageWidth / 2, 280, { align: 'center' });
  doc.setTextColor(0, 0, 0);

  // Footer
  doc.setFontSize(8);
  doc.text('NodePrint', pageWidth / 2, 290, { align: 'center' });
}

function drawStatBox(doc: jsPDF, x: number, y: number, width: number, value: string, label: string) {
  const height = 35;

  // Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, width, height, 3, 3, 'FD');

  // Value
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text(value, x + width / 2, y + 18, { align: 'center' });

  // Label
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(label, x + width / 2, y + 28, { align: 'center' });
  doc.setTextColor(0, 0, 0);
}

function addPartsSpecification(
  doc: jsPDF,
  connectorStats: ConnectorStats,
  rodStats: { total: number; totalLength: number; byLength: Record<number, number> },
  _profiles: Record<string, RodProfile>, // Reserved for future use
  t: typeof translations.en
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(t.partsSpecification, pageWidth / 2, y, { align: 'center' });
  y += 15;

  // Connectors section
  doc.setFontSize(14);
  doc.text(t.connectors, 20, y);
  y += 8;

  // Connector table header
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(t.type, 20, y);
  doc.text(t.quantity, 80, y);
  y += 6;

  // Table rows
  doc.setFont('helvetica', 'normal');
  const sortedValences = Object.entries(connectorStats.byValence)
    .sort(([a], [b]) => Number(a) - Number(b));

  for (const [valence, count] of sortedValences) {
    doc.text(`${valence}-${t.way}`, 20, y);
    doc.text(count.toString(), 80, y);
    y += 5;
  }

  // Total
  doc.setFont('helvetica', 'bold');
  y += 2;
  doc.text(t.total, 20, y);
  doc.text(connectorStats.total.toString(), 80, y);
  y += 15;

  // Rods section
  doc.setFontSize(14);
  doc.text(t.rods, 20, y);
  y += 8;

  // Rod table header
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(t.length, 20, y);
  doc.text(t.quantity, 80, y);
  y += 6;

  // Table rows
  doc.setFont('helvetica', 'normal');
  const sortedLengths = Object.entries(rodStats.byLength)
    .sort(([a], [b]) => Number(a) - Number(b));

  for (const [length, count] of sortedLengths) {
    doc.text(`${length} mm`, 20, y);
    doc.text(count.toString(), 80, y);
    y += 5;
  }

  // Total
  doc.setFont('helvetica', 'bold');
  y += 2;
  doc.text(t.total, 20, y);
  doc.text(`${rodStats.total} (${(rodStats.totalLength / 1000).toFixed(2)}m)`, 80, y);
}

function addSchemaPage(doc: jsPDF, schemaImage: string, t: typeof translations.en) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(t.assemblySchema, pageWidth / 2, 20, { align: 'center' });

  // Image
  doc.addImage(schemaImage, 'PNG', 20, 30, pageWidth - 40, pageWidth - 40);

  // Legend
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(t.schemaLegend, pageWidth / 2, 280, { align: 'center' });
}

function addPrintingTips(doc: jsPDF, exportMode: ExportMode, t: typeof translations.en) {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(t.printingTips, pageWidth / 2, y, { align: 'center' });
  y += 15;

  // FDM settings
  doc.setFontSize(14);
  doc.text(t.fdmSettings, 20, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const settings = [
    `${t.layerHeight}: 0.2mm`,
    `${t.infill}: 20-30%`,
    `${t.walls}: 3 ${t.perimeters}`,
    `${t.material}: PLA / PETG`,
    `${t.supports}: ${exportMode === 'miniFrame' ? t.recommended : t.usuallyNotNeeded}`,
  ];

  for (const setting of settings) {
    doc.text(`• ${setting}`, 25, y);
    y += 6;
  }

  y += 10;

  // Mode-specific tips
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(exportMode === 'miniFrame' ? t.miniFrameTips : t.labeledPlatformsTips, 20, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');

  const tips = exportMode === 'miniFrame'
    ? [
        t.miniFrameTip1,
        t.miniFrameTip2,
        t.miniFrameTip3,
      ]
    : [
        t.labeledPlatformsTip1,
        t.labeledPlatformsTip2,
        t.labeledPlatformsTip3,
      ];

  for (const tip of tips) {
    const lines = doc.splitTextToSize(tip, pageWidth - 50);
    doc.text(lines, 25, y);
    y += lines.length * 5 + 3;
  }
}

// ============================================
// 3D Schema Renderer
// ============================================

/**
 * Render 3D schema with node IDs to image.
 */
async function render3DSchema(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): Promise<string> {
  // Create offscreen renderer
  const renderer = new THREE.WebGLRenderer({
    preserveDrawingBuffer: true,
    antialias: true,
  });
  renderer.setSize(1024, 1024);
  renderer.setClearColor(0xffffff, 1);

  // Create scene
  const scene = new THREE.Scene();

  // Add edges as lines
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x64748b, linewidth: 2 });

  for (const edge of Object.values(edges)) {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];

    if (n1 && n2) {
      const points = [
        new THREE.Vector3(...n1.position),
        new THREE.Vector3(...n2.position),
      ];
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geometry, edgeMaterial);
      scene.add(line);
    }
  }

  // Add nodes as spheres with labels
  const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  let nodeIndex = 1;

  for (const node of Object.values(nodes)) {
    const hasEdges = Object.values(edges).some(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (hasEdges) {
      // Sphere
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(3, 16, 16),
        nodeMaterial
      );
      sphere.position.set(...node.position);
      scene.add(sphere);

      // Label (using sprite with canvas)
      const label = createLabelSprite(String(nodeIndex));
      label.position.set(
        node.position[0],
        node.position[1] + 8,
        node.position[2]
      );
      scene.add(label);

      nodeIndex++;
    }
  }

  // Calculate bounding box and camera position
  const box = new THREE.Box3();
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      box.expandByObject(obj);
    }
  });

  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  // Orthographic camera
  const aspect = 1;
  const frustumSize = maxDim * 1.5;
  const camera = new THREE.OrthographicCamera(
    -frustumSize * aspect / 2,
    frustumSize * aspect / 2,
    frustumSize / 2,
    -frustumSize / 2,
    0.1,
    1000
  );

  // Isometric view
  camera.position.set(
    center.x + maxDim,
    center.y + maxDim,
    center.z + maxDim
  );
  camera.lookAt(center);

  // Add lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 1);
  scene.add(ambientLight);

  // Render
  renderer.render(scene, camera);

  // Get image data
  const dataUrl = renderer.domElement.toDataURL('image/png');

  // Cleanup
  renderer.dispose();

  return dataUrl;
}

/**
 * Create sprite with text label.
 */
function createLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;

  const ctx = canvas.getContext('2d')!;

  // Background circle
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();

  // Text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 32);

  const texture = new THREE.CanvasTexture(canvas);
  const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
  const sprite = new THREE.Sprite(spriteMaterial);
  sprite.scale.set(10, 10, 1);

  return sprite;
}

// ============================================
// Stats Calculation
// ============================================

function calculateConnectorStats(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): ConnectorStats {
  const byValence: Record<number, number> = {};
  let total = 0;

  for (const node of Object.values(nodes)) {
    const valence = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    ).length;

    if (valence > 0) {
      byValence[valence] = (byValence[valence] || 0) + 1;
      total++;
    }
  }

  return { total, byValence };
}

function calculateRodStats(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  _profiles: Record<string, RodProfile> // Reserved for future use
): { total: number; totalLength: number; byLength: Record<number, number> } {
  const byLength: Record<number, number> = {};
  let total = 0;
  let totalLength = 0;

  for (const edge of Object.values(edges)) {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];

    if (n1 && n2) {
      const p1 = new THREE.Vector3(...n1.position);
      const p2 = new THREE.Vector3(...n2.position);
      const length = Math.round(p1.distanceTo(p2));

      byLength[length] = (byLength[length] || 0) + 1;
      totalLength += length;
      total++;
    }
  }

  return { total, totalLength, byLength };
}

// ============================================
// Translations
// ============================================

const translations = {
  en: {
    assemblyGuide: 'Assembly Guide',
    connectors: 'Connectors',
    rods: 'Rods',
    totalLength: 'Total Length',
    generated: 'Generated',
    partsSpecification: 'Parts Specification',
    type: 'Type',
    quantity: 'Qty',
    way: 'way',
    total: 'Total',
    length: 'Length',
    assemblySchema: 'Assembly Schema',
    schemaLegend: 'Numbers indicate connector IDs',
    printingTips: 'Printing Tips',
    fdmSettings: 'FDM Settings',
    layerHeight: 'Layer height',
    infill: 'Infill',
    walls: 'Walls',
    perimeters: 'perimeters',
    material: 'Material',
    supports: 'Supports',
    recommended: 'Recommended',
    usuallyNotNeeded: 'Usually not needed',
    miniFrameTips: 'Mini-Frame Mode Tips',
    miniFrameTip1: '1. The printed mini-model is a physical assembly instruction.',
    miniFrameTip2: '2. Remove supports carefully after printing.',
    miniFrameTip3: '3. Use the mini-model as a reference while assembling the full-size frame.',
    labeledPlatformsTips: 'Labeled Platforms Mode Tips',
    labeledPlatformsTip1: '1. Each connector has a number cut through the platform.',
    labeledPlatformsTip2: '2. The platform can be broken off or cut after printing.',
    labeledPlatformsTip3: '3. Match connector numbers to positions in the schema.',
  },
  ru: {
    assemblyGuide: 'Инструкция по сборке',
    connectors: 'Коннекторы',
    rods: 'Стержни',
    totalLength: 'Общая длина',
    generated: 'Создано',
    partsSpecification: 'Спецификация деталей',
    type: 'Тип',
    quantity: 'Кол-во',
    way: 'луч',
    total: 'Всего',
    length: 'Длина',
    assemblySchema: 'Схема сборки',
    schemaLegend: 'Номера обозначают ID коннекторов',
    printingTips: 'Советы по печати',
    fdmSettings: 'Настройки FDM',
    layerHeight: 'Высота слоя',
    infill: 'Заполнение',
    walls: 'Стенки',
    perimeters: 'периметров',
    material: 'Материал',
    supports: 'Поддержки',
    recommended: 'Рекомендуются',
    usuallyNotNeeded: 'Обычно не нужны',
    miniFrameTips: 'Советы для режима Mini-Frame',
    miniFrameTip1: '1. Напечатанная мини-модель — это физическая инструкция по сборке.',
    miniFrameTip2: '2. Аккуратно удалите поддержки после печати.',
    miniFrameTip3: '3. Используйте мини-модель как образец при сборке каркаса.',
    labeledPlatformsTips: 'Советы для режима Labeled Platforms',
    labeledPlatformsTip1: '1. Каждый коннектор имеет вырезанный номер на площадке.',
    labeledPlatformsTip2: '2. Площадку можно отломить или срезать после печати.',
    labeledPlatformsTip3: '3. Сопоставьте номера коннекторов с позициями на схеме.',
  },
};
