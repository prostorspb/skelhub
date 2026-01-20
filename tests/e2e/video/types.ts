/**
 * Video Generator Types
 *
 * TypeScript definitions for video recording and generation.
 */

/**
 * Video quality presets
 */
export type VideoQuality = 'low' | 'medium' | 'high' | '4k';

/**
 * Video resolution configuration
 */
export interface VideoResolution {
  width: number;
  height: number;
}

/**
 * Predefined resolutions
 */
export const VIDEO_RESOLUTIONS: Record<VideoQuality, VideoResolution> = {
  low: { width: 1280, height: 720 },
  medium: { width: 1920, height: 1080 },
  high: { width: 2560, height: 1440 },
  '4k': { width: 3840, height: 2160 },
};

/**
 * Video recording configuration
 */
export interface VideoConfig {
  /** Output directory for videos */
  outputDir: string;
  /** Video quality preset */
  quality: VideoQuality;
  /** Custom resolution (overrides quality preset) */
  resolution?: VideoResolution;
  /** Frame rate */
  fps?: number;
  /** Whether to show cursor indicator */
  showCursor: boolean;
  /** Whether to show step indicator */
  showStepIndicator: boolean;
  /** Whether to show narration overlay */
  showNarration: boolean;
  /** Intro duration in ms */
  introDuration: number;
  /** Outro duration in ms */
  outroDuration: number;
  /** Default delay between steps for video pacing */
  stepDelay: number;
  /** Narration style */
  narrationStyle: NarrationStyle;
}

/**
 * Narration display style
 */
export interface NarrationStyle {
  /** Background color (with alpha) */
  backgroundColor: string;
  /** Text color */
  textColor: string;
  /** Font size in pixels */
  fontSize: number;
  /** Font family */
  fontFamily: string;
  /** Padding in pixels */
  padding: number;
  /** Border radius in pixels */
  borderRadius: number;
  /** Position on screen */
  position: 'top' | 'bottom' | 'center';
  /** Animation type */
  animation: 'fade' | 'slide' | 'none';
}

/**
 * Default video configuration
 */
export const DEFAULT_VIDEO_CONFIG: VideoConfig = {
  outputDir: './test-results/videos',
  quality: 'medium',
  fps: 30,
  showCursor: true,
  showStepIndicator: true,
  showNarration: true,
  introDuration: 2000,
  outroDuration: 3000,
  stepDelay: 500,
  narrationStyle: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    textColor: '#ffffff',
    fontSize: 24,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    padding: 20,
    borderRadius: 8,
    position: 'bottom',
    animation: 'fade',
  },
};

/**
 * Cursor indicator configuration
 */
export interface CursorConfig {
  /** Cursor size in pixels */
  size: number;
  /** Cursor color */
  color: string;
  /** Click animation color */
  clickColor: string;
  /** Click animation duration */
  clickDuration: number;
  /** Whether to show trail */
  showTrail: boolean;
  /** Trail length */
  trailLength: number;
}

/**
 * Default cursor configuration
 */
export const DEFAULT_CURSOR_CONFIG: CursorConfig = {
  size: 24,
  color: '#ff6b6b',
  clickColor: '#ffd93d',
  clickDuration: 200,
  showTrail: true,
  trailLength: 5,
};

/**
 * Step indicator configuration
 */
export interface StepIndicatorConfig {
  /** Whether to show step number */
  showNumber: boolean;
  /** Whether to show step description */
  showDescription: boolean;
  /** Position on screen */
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Background color */
  backgroundColor: string;
  /** Text color */
  textColor: string;
}

/**
 * Default step indicator configuration
 */
export const DEFAULT_STEP_INDICATOR_CONFIG: StepIndicatorConfig = {
  showNumber: true,
  showDescription: true,
  position: 'top-right',
  backgroundColor: 'rgba(59, 130, 246, 0.9)',
  textColor: '#ffffff',
};

/**
 * Video generation result
 */
export interface VideoResult {
  /** Whether generation succeeded */
  success: boolean;
  /** Output video path */
  videoPath?: string;
  /** Duration in seconds */
  duration?: number;
  /** File size in bytes */
  fileSize?: number;
  /** Error message if failed */
  error?: string;
  /** Screenshots captured */
  screenshots: string[];
}

/**
 * Video metadata for output
 */
export interface VideoMetadata {
  /** Scenario name */
  name: string;
  /** Description */
  description?: string;
  /** Author */
  author?: string;
  /** Creation date */
  createdAt: string;
  /** Duration in seconds */
  duration: number;
  /** Resolution */
  resolution: VideoResolution;
  /** Language */
  language?: string;
  /** Tags */
  tags?: string[];
}
