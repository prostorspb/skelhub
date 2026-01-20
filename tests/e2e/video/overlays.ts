/**
 * Video Overlays
 *
 * Injects overlay elements into the page for video recording:
 * - Narration text
 * - Cursor indicator
 * - Step indicator
 */

import { Page } from '@playwright/test';
import type {
  NarrationStyle,
  CursorConfig,
  StepIndicatorConfig,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_STEP_INDICATOR_CONFIG,
} from './types';

/**
 * Inject overlay styles and elements into page
 */
export async function injectOverlays(page: Page): Promise<void> {
  await page.evaluate(() => {
    // Check if already injected
    if (document.getElementById('nodeprint-video-overlay')) return;

    // Create overlay container
    const overlay = document.createElement('div');
    overlay.id = 'nodeprint-video-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 99999;
    `;

    // Narration container
    const narration = document.createElement('div');
    narration.id = 'video-narration';
    narration.style.cssText = `
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      max-width: 80%;
      text-align: center;
      opacity: 0;
      transition: opacity 0.3s ease-in-out;
    `;
    overlay.appendChild(narration);

    // Cursor indicator
    const cursor = document.createElement('div');
    cursor.id = 'video-cursor';
    cursor.style.cssText = `
      position: absolute;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #ff6b6b;
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      transform: translate(-50%, -50%);
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.15s;
    `;
    overlay.appendChild(cursor);

    // Cursor click effect
    const clickEffect = document.createElement('div');
    clickEffect.id = 'video-click-effect';
    clickEffect.style.cssText = `
      position: absolute;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: rgba(255, 217, 61, 0.6);
      transform: translate(-50%, -50%) scale(0);
      pointer-events: none;
    `;
    overlay.appendChild(clickEffect);

    // Step indicator
    const stepIndicator = document.createElement('div');
    stepIndicator.id = 'video-step-indicator';
    stepIndicator.style.cssText = `
      position: absolute;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      background: rgba(59, 130, 246, 0.9);
      color: white;
      border-radius: 8px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 14px;
      opacity: 0;
      transition: opacity 0.2s;
    `;
    overlay.appendChild(stepIndicator);

    // Intro/Outro container
    const introOutro = document.createElement('div');
    introOutro.id = 'video-intro-outro';
    introOutro.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%);
      opacity: 0;
      transition: opacity 0.5s;
    `;
    overlay.appendChild(introOutro);

    document.body.appendChild(overlay);
  });
}

/**
 * Show narration text
 */
export async function showNarration(
  page: Page,
  text: string,
  style: Partial<NarrationStyle> = {},
  duration: number = 3000
): Promise<void> {
  await page.evaluate(({ text, style, duration }) => {
    const narration = document.getElementById('video-narration');
    if (!narration) return;

    // Apply style
    const position = style.position || 'bottom';
    const positionStyles: Record<string, string> = {
      top: 'top: 40px; bottom: auto;',
      center: 'top: 50%; transform: translate(-50%, -50%);',
      bottom: 'bottom: 60px; top: auto;',
    };

    narration.style.cssText += `
      ${positionStyles[position]}
      background: ${style.backgroundColor || 'rgba(0, 0, 0, 0.8)'};
      color: ${style.textColor || '#ffffff'};
      font-size: ${style.fontSize || 24}px;
      font-family: ${style.fontFamily || 'system-ui, -apple-system, sans-serif'};
      padding: ${style.padding || 20}px ${(style.padding || 20) * 1.5}px;
      border-radius: ${style.borderRadius || 8}px;
    `;

    narration.textContent = text;
    narration.style.opacity = '1';

    // Auto-hide after duration
    setTimeout(() => {
      narration.style.opacity = '0';
    }, duration);
  }, { text, style, duration });
}

/**
 * Hide narration
 */
export async function hideNarration(page: Page): Promise<void> {
  await page.evaluate(() => {
    const narration = document.getElementById('video-narration');
    if (narration) {
      narration.style.opacity = '0';
    }
  });
}

/**
 * Show cursor at position
 */
export async function showCursor(
  page: Page,
  x: number,
  y: number,
  config: Partial<CursorConfig> = {}
): Promise<void> {
  await page.evaluate(({ x, y, config }) => {
    const cursor = document.getElementById('video-cursor');
    if (!cursor) return;

    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
    cursor.style.width = `${config.size || 24}px`;
    cursor.style.height = `${config.size || 24}px`;
    cursor.style.background = config.color || '#ff6b6b';
    cursor.style.opacity = '1';
  }, { x, y, config });
}

/**
 * Move cursor to position with animation
 */
export async function moveCursor(
  page: Page,
  toX: number,
  toY: number,
  duration: number = 300
): Promise<void> {
  await page.evaluate(({ toX, toY, duration }) => {
    const cursor = document.getElementById('video-cursor');
    if (!cursor) return;

    cursor.style.transition = `left ${duration}ms ease-out, top ${duration}ms ease-out`;
    cursor.style.left = `${toX}px`;
    cursor.style.top = `${toY}px`;
  }, { toX, toY, duration });

  await page.waitForTimeout(duration);
}

/**
 * Hide cursor
 */
export async function hideCursor(page: Page): Promise<void> {
  await page.evaluate(() => {
    const cursor = document.getElementById('video-cursor');
    if (cursor) {
      cursor.style.opacity = '0';
    }
  });
}

/**
 * Animate cursor click
 */
export async function animateClick(
  page: Page,
  x: number,
  y: number,
  config: Partial<CursorConfig> = {}
): Promise<void> {
  await page.evaluate(({ x, y, config }) => {
    const effect = document.getElementById('video-click-effect');
    if (!effect) return;

    effect.style.left = `${x}px`;
    effect.style.top = `${y}px`;
    effect.style.background = `${config.clickColor || 'rgba(255, 217, 61, 0.6)'}`;
    effect.style.transform = 'translate(-50%, -50%) scale(0)';

    // Trigger animation
    requestAnimationFrame(() => {
      effect.style.transition = `transform ${config.clickDuration || 200}ms ease-out, opacity ${config.clickDuration || 200}ms ease-out`;
      effect.style.transform = 'translate(-50%, -50%) scale(1.5)';
      effect.style.opacity = '0';
    });

    // Reset after animation
    setTimeout(() => {
      effect.style.transition = 'none';
      effect.style.transform = 'translate(-50%, -50%) scale(0)';
      effect.style.opacity = '1';
    }, (config.clickDuration || 200) + 50);
  }, { x, y, config });

  await page.waitForTimeout((config.clickDuration || 200) + 50);
}

/**
 * Update step indicator
 */
export async function updateStepIndicator(
  page: Page,
  stepNumber: number,
  totalSteps: number,
  description?: string,
  config: Partial<StepIndicatorConfig> = {}
): Promise<void> {
  await page.evaluate(({ stepNumber, totalSteps, description, config }) => {
    const indicator = document.getElementById('video-step-indicator');
    if (!indicator) return;

    // Position
    const positions: Record<string, string> = {
      'top-left': 'top: 20px; left: 20px; right: auto; bottom: auto;',
      'top-right': 'top: 20px; right: 20px; left: auto; bottom: auto;',
      'bottom-left': 'bottom: 20px; left: 20px; right: auto; top: auto;',
      'bottom-right': 'bottom: 20px; right: 20px; left: auto; top: auto;',
    };

    indicator.style.cssText += `
      ${positions[config.position || 'top-right']}
      background: ${config.backgroundColor || 'rgba(59, 130, 246, 0.9)'};
      color: ${config.textColor || '#ffffff'};
    `;

    let content = '';
    if (config.showNumber !== false) {
      content += `<div style="font-weight: 600;">Step ${stepNumber}/${totalSteps}</div>`;
    }
    if (config.showDescription !== false && description) {
      content += `<div style="font-size: 12px; opacity: 0.9; margin-top: 4px;">${description}</div>`;
    }

    indicator.innerHTML = content;
    indicator.style.opacity = '1';
  }, { stepNumber, totalSteps, description, config });
}

/**
 * Hide step indicator
 */
export async function hideStepIndicator(page: Page): Promise<void> {
  await page.evaluate(() => {
    const indicator = document.getElementById('video-step-indicator');
    if (indicator) {
      indicator.style.opacity = '0';
    }
  });
}

/**
 * Show intro screen
 */
export async function showIntro(
  page: Page,
  title: string,
  subtitle?: string,
  duration: number = 2000
): Promise<void> {
  await page.evaluate(({ title, subtitle }) => {
    const intro = document.getElementById('video-intro-outro');
    if (!intro) return;

    intro.innerHTML = `
      <div style="
        font-size: 48px;
        font-weight: 700;
        color: white;
        text-align: center;
        margin-bottom: 16px;
        font-family: system-ui, -apple-system, sans-serif;
      ">${title}</div>
      ${subtitle ? `
        <div style="
          font-size: 24px;
          color: rgba(255,255,255,0.8);
          text-align: center;
          font-family: system-ui, -apple-system, sans-serif;
        ">${subtitle}</div>
      ` : ''}
    `;
    intro.style.opacity = '1';
  }, { title, subtitle });

  await page.waitForTimeout(duration);

  await page.evaluate(() => {
    const intro = document.getElementById('video-intro-outro');
    if (intro) {
      intro.style.opacity = '0';
    }
  });

  await page.waitForTimeout(500); // Fade out time
}

/**
 * Show outro screen
 */
export async function showOutro(
  page: Page,
  title: string = 'Tutorial Complete!',
  subtitle?: string,
  duration: number = 3000
): Promise<void> {
  await page.evaluate(({ title, subtitle }) => {
    const outro = document.getElementById('video-intro-outro');
    if (!outro) return;

    outro.innerHTML = `
      <div style="
        font-size: 48px;
        font-weight: 700;
        color: white;
        text-align: center;
        margin-bottom: 16px;
        font-family: system-ui, -apple-system, sans-serif;
      ">${title}</div>
      ${subtitle ? `
        <div style="
          font-size: 24px;
          color: rgba(255,255,255,0.8);
          text-align: center;
          font-family: system-ui, -apple-system, sans-serif;
        ">${subtitle}</div>
      ` : ''}
      <div style="
        margin-top: 40px;
        padding: 12px 32px;
        background: rgba(255,255,255,0.1);
        border-radius: 8px;
        color: rgba(255,255,255,0.7);
        font-size: 16px;
        font-family: system-ui, -apple-system, sans-serif;
      ">NodePrint - 3D Frame Designer</div>
    `;
    outro.style.opacity = '1';
  }, { title, subtitle });

  await page.waitForTimeout(duration);
}

/**
 * Remove all overlays
 */
export async function removeOverlays(page: Page): Promise<void> {
  await page.evaluate(() => {
    const overlay = document.getElementById('nodeprint-video-overlay');
    if (overlay) {
      overlay.remove();
    }
  });
}
