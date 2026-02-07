/**
 * Thumbnail Generation Service
 *
 * Captures screenshots from the Three.js canvas for project thumbnails.
 */

const THUMBNAIL_WIDTH = 200;
const THUMBNAIL_HEIGHT = 150;
const THUMBNAIL_QUALITY = 0.7;

/**
 * Captures the current 3D canvas and returns a thumbnail data URL.
 * @param canvas The canvas element to capture (typically from Three.js renderer)
 * @returns Base64 data URL of the thumbnail, or null if capture fails
 */
export function captureCanvasThumbnail(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) {
    console.warn('[Thumbnail] No canvas provided');
    return null;
  }

  try {
    // Create an offscreen canvas for resizing
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = THUMBNAIL_WIDTH;
    offscreenCanvas.height = THUMBNAIL_HEIGHT;

    const ctx = offscreenCanvas.getContext('2d');
    if (!ctx) {
      console.warn('[Thumbnail] Failed to get 2D context');
      return null;
    }

    // Draw the source canvas scaled down to thumbnail size
    ctx.drawImage(
      canvas,
      0,
      0,
      canvas.width,
      canvas.height,
      0,
      0,
      THUMBNAIL_WIDTH,
      THUMBNAIL_HEIGHT
    );

    // Convert to data URL
    const dataUrl = offscreenCanvas.toDataURL('image/jpeg', THUMBNAIL_QUALITY);

    return dataUrl;
  } catch (error) {
    console.error('[Thumbnail] Failed to capture:', error);
    return null;
  }
}

/**
 * Finds the Three.js canvas in the DOM and captures a thumbnail.
 * @returns Base64 data URL of the thumbnail, or null if capture fails
 */
export function captureViewportThumbnail(): string | null {
  // Try to find the Three.js canvas
  // The canvas is typically inside a div with specific classes or data attributes
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;

  if (!canvas) {
    console.warn('[Thumbnail] No canvas found in DOM');
    return null;
  }

  return captureCanvasThumbnail(canvas);
}

/**
 * Generates a placeholder thumbnail with text.
 * Used when no canvas is available (e.g., empty project).
 * @param text Text to display on the placeholder
 * @returns Base64 data URL of the placeholder
 */
export function generatePlaceholderThumbnail(text: string = 'No Preview'): string {
  const canvas = document.createElement('canvas');
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = THUMBNAIL_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }

  // Background
  ctx.fillStyle = '#1e293b'; // slate-800
  ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);

  // Grid pattern
  ctx.strokeStyle = '#334155'; // slate-700
  ctx.lineWidth = 1;
  const gridSize = 20;
  for (let x = 0; x <= THUMBNAIL_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, THUMBNAIL_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= THUMBNAIL_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(THUMBNAIL_WIDTH, y);
    ctx.stroke();
  }

  // Text
  ctx.fillStyle = '#64748b'; // slate-500
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, THUMBNAIL_WIDTH / 2, THUMBNAIL_HEIGHT / 2);

  return canvas.toDataURL('image/jpeg', THUMBNAIL_QUALITY);
}

/**
 * Hook-compatible function to capture and save thumbnail for a project.
 * This is called after saving a backup.
 */
export async function captureThumbnailForProject(
  projectId: string,
  updateThumbnail: (projectId: string, dataUrl: string) => void
): Promise<void> {
  // Small delay to ensure canvas is rendered
  await new Promise((resolve) => setTimeout(resolve, 100));

  const thumbnail = captureViewportThumbnail();

  if (thumbnail) {
    updateThumbnail(projectId, thumbnail);
    console.log('[Thumbnail] Saved for project:', projectId);
  } else {
    // Generate placeholder
    const placeholder = generatePlaceholderThumbnail();
    if (placeholder) {
      updateThumbnail(projectId, placeholder);
      console.log('[Thumbnail] Using placeholder for project:', projectId);
    }
  }
}
