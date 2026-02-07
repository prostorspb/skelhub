// ==UserScript==
// @name         Layout Editor for AI
// @namespace    http://tampermonkey.net/
// @version      0.9
// @description  Visual layout editor that exports changes for AI assistants
// @author       NodePrint
// @match        http://localhost:*/*
// @match        https://*/*
// @grant        GM_setClipboard
// @grant        GM_download
// ==/UserScript==

(function() {
    'use strict';

    // ============================================
    // STATE
    // ============================================
    let isEditMode = false;
    let initialStates = new Map(); // element -> {rect, computedStyle}
    let selectedElements = new Set();
    let elementComments = new Map(); // element -> comment string
    let commentBadges = new Map(); // element -> badge DOM element
    let dragState = null;
    let resizeState = null;

    // Undo/Redo stacks
    let undoStack = [];
    let redoStack = [];
    const MAX_UNDO = 50;

    // Pin comments (for canvas/non-DOM areas)
    let pins = []; // {id, x, y, comment}
    let pinMode = false;
    let nextPinId = 1;

    // ============================================
    // UI STYLES
    // ============================================
    const STYLES = `
        .le-toolbar {
            position: fixed;
            top: 10px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 999999;
            display: flex;
            gap: 8px;
            padding: 8px 12px;
            background: rgba(30, 30, 30, 0.85);
            backdrop-filter: blur(10px);
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            cursor: move;
            user-select: none;
        }

        .le-toolbar.le-dragging {
            opacity: 0.9;
        }

        .le-toolbar-drag-hint {
            color: #6b7280;
            font-size: 10px;
            display: flex;
            align-items: center;
            padding-right: 8px;
            border-right: 1px solid #4b5563;
            margin-right: 4px;
            cursor: move;
        }

        .le-btn {
            padding: 6px 10px;
            border: none;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s;
        }

        .le-btn-primary {
            background: #3b82f6;
            color: white;
        }
        .le-btn-primary:hover { background: #2563eb; }

        .le-btn-success {
            background: #22c55e;
            color: white;
        }
        .le-btn-success:hover { background: #16a34a; }

        .le-btn-danger {
            background: #ef4444;
            color: white;
        }
        .le-btn-danger:hover { background: #dc2626; }

        .le-btn-secondary {
            background: #4b5563;
            color: white;
        }
        .le-btn-secondary:hover { background: #374151; }

        .le-status {
            color: #9ca3af;
            font-size: 12px;
            display: flex;
            align-items: center;
            padding: 0 8px;
        }

        .le-editable {
            outline: 2px dashed rgba(59, 130, 246, 0.5) !important;
            cursor: move !important;
        }

        .le-editable:hover {
            outline: 2px solid #3b82f6 !important;
            background-color: rgba(59, 130, 246, 0.1) !important;
        }

        .le-selected {
            outline: 3px solid #22c55e !important;
            box-shadow: 0 0 0 6px rgba(34, 197, 94, 0.2) !important;
            background-color: rgba(34, 197, 94, 0.05) !important;
        }

        .le-changed {
            outline: 3px solid #f59e0b !important;
            background-color: rgba(245, 158, 11, 0.1) !important;
        }

        .le-resize-handle {
            position: fixed;
            width: 14px;
            height: 14px;
            background: #3b82f6;
            border: 2px solid white;
            border-radius: 3px;
            z-index: 999998;
            box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }

        .le-resize-handle.se { cursor: se-resize; }
        .le-resize-handle.sw { cursor: sw-resize; }
        .le-resize-handle.ne { cursor: ne-resize; }
        .le-resize-handle.nw { cursor: nw-resize; }

        .le-has-comment {
            outline: 3px solid #a855f7 !important;
            box-shadow: 0 0 0 6px rgba(168, 85, 247, 0.2) !important;
            background-color: rgba(168, 85, 247, 0.1) !important;
        }

        .le-comment-badge {
            position: fixed;
            background: #a855f7;
            color: white;
            font-size: 11px;
            padding: 4px 8px;
            border-radius: 4px;
            max-width: 200px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            z-index: 999997;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            pointer-events: none;
        }

        .le-comment-input {
            position: fixed;
            z-index: 9999999;
            background: #1e1e1e;
            border: 2px solid #a855f7;
            border-radius: 8px;
            padding: 8px 12px;
            color: white;
            font-size: 13px;
            min-width: 250px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.4);
        }

        .le-comment-input::placeholder {
            color: #9ca3af;
        }

        .le-distance-line {
            position: fixed;
            background: #f97316;
            z-index: 999996;
            pointer-events: none;
        }

        .le-distance-label {
            position: fixed;
            background: #f97316;
            color: white;
            font-size: 10px;
            padding: 2px 4px;
            border-radius: 3px;
            z-index: 999996;
            pointer-events: none;
            font-family: monospace;
        }

        .le-pin {
            position: fixed;
            width: 24px;
            height: 24px;
            background: #ec4899;
            border: 3px solid white;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            z-index: 999995;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .le-pin:hover {
            background: #db2777;
            transform: rotate(-45deg) scale(1.1);
        }

        .le-pin-number {
            transform: rotate(45deg);
            color: white;
            font-size: 10px;
            font-weight: bold;
        }

        .le-pin-label {
            position: fixed;
            background: #ec4899;
            color: white;
            font-size: 11px;
            padding: 4px 8px;
            border-radius: 4px;
            z-index: 999994;
            max-width: 200px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        }

        .le-pin-mode-active {
            cursor: crosshair !important;
        }

        .le-pin-mode-hint {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(236, 72, 153, 0.9);
            color: white;
            padding: 16px 24px;
            border-radius: 12px;
            font-size: 14px;
            z-index: 999999;
            pointer-events: none;
        }

        .le-modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            z-index: 9999999;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .le-modal {
            background: #1e1e1e;
            border-radius: 16px;
            padding: 24px;
            min-width: 500px;
            max-width: 800px;
            max-height: 80vh;
            overflow: auto;
            color: white;
        }

        .le-modal h2 {
            margin: 0 0 16px 0;
            font-size: 18px;
        }

        .le-modal textarea {
            width: 100%;
            min-height: 100px;
            padding: 12px;
            border: 1px solid #374151;
            border-radius: 8px;
            background: #111;
            color: white;
            font-size: 14px;
            resize: vertical;
            margin-bottom: 16px;
        }

        .le-modal pre {
            background: #111;
            padding: 12px;
            border-radius: 8px;
            font-size: 12px;
            overflow: auto;
            max-height: 300px;
            margin-bottom: 16px;
        }

        .le-modal-buttons {
            display: flex;
            gap: 8px;
            justify-content: flex-end;
        }

        .le-info-badge {
            position: absolute;
            top: -20px;
            left: 0;
            background: #3b82f6;
            color: white;
            font-size: 10px;
            padding: 2px 6px;
            border-radius: 4px;
            white-space: nowrap;
            pointer-events: none;
            z-index: 999997;
        }
    `;

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================

    function getElementSelector(el, includeNth = false) {
        if (el.id) return `#${el.id}`;

        let selector = el.tagName.toLowerCase();

        // Add classes (filtered, clean whitespace)
        if (el.className && typeof el.className === 'string') {
            const classes = el.className
                .replace(/[\n\r\t]/g, ' ')  // Remove newlines/tabs
                .split(' ')
                .map(c => c.trim())
                .filter(c => c && !c.startsWith('le-') && c.length < 30)
                .slice(0, 2)
                .join('.');
            if (classes) selector = `${selector}.${classes}`;
        }

        // Add :nth-child for uniqueness
        if (includeNth && el.parentElement) {
            const siblings = Array.from(el.parentElement.children);
            const sameTagSiblings = siblings.filter(s => s.tagName === el.tagName);
            if (sameTagSiblings.length > 1) {
                const index = sameTagSiblings.indexOf(el) + 1;
                selector += `:nth-of-type(${index})`;
            }
        }

        return selector;
    }

    function getElementPath(el) {
        const parts = [];
        let current = el;
        let depth = 0;

        while (current && current !== document.body && depth < 5) {
            const tag = current.tagName.toLowerCase();
            let selector = getElementSelector(current, depth === 0);

            // For table rows/cells, always add nth-child for context
            if (tag === 'tr' || tag === 'td' || tag === 'th' || tag === 'li') {
                if (current.parentElement) {
                    const siblings = Array.from(current.parentElement.children);
                    const index = siblings.indexOf(current) + 1;
                    // Only add if not already has nth
                    if (!selector.includes(':nth')) {
                        selector += `:nth-child(${index})`;
                    }
                }
            }

            parts.unshift(selector);
            current = current.parentElement;
            depth++;
        }

        return parts.join(' > ');
    }

    function getElementText(el) {
        // Get short text content for identification
        const text = el.textContent?.trim().substring(0, 30);
        if (text && text.length > 0 && text.length < 30) {
            return text;
        }
        // Try button value, placeholder, aria-label
        return el.value || el.placeholder || el.getAttribute('aria-label') || null;
    }

    function getElementDescription(el) {
        const tag = el.tagName.toLowerCase();
        const text = getElementText(el);
        const selector = getElementSelector(el, true);

        if (text) {
            return `${selector} "${text}"`;
        }
        return selector;
    }

    function getComputedRect(el) {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            // Layout styles
            position: style.position,
            top: style.top,
            left: style.left,
            right: style.right,
            bottom: style.bottom,
            margin: style.margin,
            padding: style.padding,
            transform: style.transform,
            // For CSS generation
            display: style.display,
            flexDirection: style.flexDirection,
            justifyContent: style.justifyContent,
            alignItems: style.alignItems,
            gap: style.gap
        };
    }

    function suggestCSS(change) {
        const suggestions = [];
        const d = change.delta;
        const before = change.computedBefore;

        if (!before) return [];

        // Position-based suggestions
        if (before.position === 'static' || before.position === 'relative') {
            if (d.x !== 0 || d.y !== 0) {
                suggestions.push({
                    property: 'position',
                    value: 'relative',
                    reason: 'Enable positioning'
                });
                if (d.x !== 0) {
                    suggestions.push({
                        property: 'left',
                        value: `${d.x}px`,
                        reason: `Move ${d.x > 0 ? 'right' : 'left'} by ${Math.abs(d.x)}px`
                    });
                }
                if (d.y !== 0) {
                    suggestions.push({
                        property: 'top',
                        value: `${d.y}px`,
                        reason: `Move ${d.y > 0 ? 'down' : 'up'} by ${Math.abs(d.y)}px`
                    });
                }
            }
        } else if (before.position === 'absolute' || before.position === 'fixed') {
            if (d.x !== 0) {
                const currentLeft = parseInt(before.left) || 0;
                suggestions.push({
                    property: 'left',
                    value: `${currentLeft + d.x}px`,
                    reason: `Was ${before.left}`
                });
            }
            if (d.y !== 0) {
                const currentTop = parseInt(before.top) || 0;
                suggestions.push({
                    property: 'top',
                    value: `${currentTop + d.y}px`,
                    reason: `Was ${before.top}`
                });
            }
        }

        // Size suggestions
        if (d.width !== 0) {
            suggestions.push({
                property: 'width',
                value: `${change.after.width}px`,
                reason: `Was ${change.before.width}px`
            });
        }
        if (d.height !== 0) {
            suggestions.push({
                property: 'height',
                value: `${change.after.height}px`,
                reason: `Was ${change.before.height}px`
            });
        }

        return suggestions;
    }

    function rectsAreDifferent(a, b) {
        const threshold = 1; // 1px threshold
        return Math.abs(a.x - b.x) > threshold ||
               Math.abs(a.y - b.y) > threshold ||
               Math.abs(a.width - b.width) > threshold ||
               Math.abs(a.height - b.height) > threshold;
    }

    // ============================================
    // EVENT BLOCKING (prevent all default actions in edit mode)
    // ============================================

    function blockAllEvents(e) {
        if (!isEditMode) return;

        // Don't block our own UI elements
        const target = e.target;
        if (target.closest('.le-toolbar') ||
            target.closest('.le-modal-overlay') ||
            target.closest('.le-modal') ||
            target.closest('.le-comment-input') ||
            target.closest('.le-pin') ||
            target.closest('.le-pin-label') ||
            target.classList.contains('le-resize-handle') ||
            target.classList.contains('le-btn') ||
            target.classList.contains('le-comment-input')) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
    }

    function setupEventBlocking() {
        // Block all interactive events
        const eventsToBlock = [
            'click', 'dblclick', 'auxclick',
            'submit', 'reset',
            'contextmenu',
            'dragstart', 'drag', 'dragend',
            'focus', 'blur',
            'input', 'change',
            'touchstart', 'touchmove', 'touchend'
        ];

        eventsToBlock.forEach(eventType => {
            document.addEventListener(eventType, blockAllEvents, true);
        });

        // Alt+Click to add any element to editing
        document.addEventListener('click', onAltClickAddElement, true);

        // Special handling for links
        document.querySelectorAll('a[href]').forEach(link => {
            link.dataset.leOriginalHref = link.href;
            link.addEventListener('click', blockAllEvents, true);
        });

        // Block form submissions
        document.querySelectorAll('form').forEach(form => {
            form.addEventListener('submit', blockAllEvents, true);
        });

        // Block buttons
        document.querySelectorAll('button, input[type="submit"], input[type="button"]').forEach(btn => {
            btn.addEventListener('click', blockAllEvents, true);
        });
    }

    function removeEventBlocking() {
        const eventsToBlock = [
            'click', 'dblclick', 'auxclick',
            'submit', 'reset',
            'contextmenu',
            'dragstart', 'drag', 'dragend',
            'focus', 'blur',
            'input', 'change',
            'touchstart', 'touchmove', 'touchend'
        ];

        eventsToBlock.forEach(eventType => {
            document.removeEventListener(eventType, blockAllEvents, true);
        });

        document.removeEventListener('click', onAltClickAddElement, true);
    }

    function onAltClickAddElement(e) {
        if (!isEditMode) return;
        if (!e.altKey) return;

        // Don't add our own UI
        if (e.target.closest('.le-toolbar') ||
            e.target.closest('.le-modal-overlay')) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();

        let el = e.target;

        // Skip text nodes, go to parent
        if (el.nodeType === 3) el = el.parentElement;

        // Skip tiny elements
        const rect = el.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) {
            el = el.parentElement;
        }

        if (!el || el === document.body) return;

        // Register if not already
        if (!initialStates.has(el)) {
            registerElement(el);
            console.log('Added element:', getElementDescription(el));
        }

        // Select it
        selectedElements.forEach(sel => sel.classList.remove('le-selected'));
        selectedElements.clear();
        selectedElements.add(el);
        el.classList.add('le-selected');

        updateResizeHandles();
        updateDistanceIndicators();
        updateToolbar();
    }

    // ============================================
    // EDIT MODE
    // ============================================

    function findEditableElements() {
        // Find significant UI elements
        const selectors = [
            // Common component names
            '[class*="panel"]',
            '[class*="toolbar"]',
            '[class*="sidebar"]',
            '[class*="header"]',
            '[class*="footer"]',
            '[class*="modal"]',
            '[class*="card"]',
            '[class*="button"]',
            '[class*="btn"]',
            '[class*="menu"]',
            '[class*="nav"]',
            '[class*="overlay"]',
            '[class*="dialog"]',
            '[class*="popup"]',
            '[class*="toast"]',
            '[class*="status"]',
            '[class*="container"]',
            '[class*="wrapper"]',
            // Tailwind positioning
            '[class*="absolute"]',
            '[class*="fixed"]',
            '[class*="relative"]',
            // Tailwind layout
            '[class*="flex"]',
            '[class*="grid"]',
            // Semantic elements
            'button',
            'nav',
            'aside',
            'header',
            'footer',
            'form',
            'input',
            'select',
            'textarea',
            // Direct children of common containers
            'section > div',
            'main > div',
            'article > div',
            '#root > div',
            '#app > div',
            // Data attributes (React/Vue)
            '[data-testid]',
            '[data-cy]'
        ];

        const elements = new Set();
        selectors.forEach(sel => {
            try {
                document.querySelectorAll(sel).forEach(el => {
                    // Skip tiny elements and our own UI
                    const rect = el.getBoundingClientRect();
                    if (rect.width > 30 && rect.height > 20 &&
                        !el.closest('.le-toolbar') &&
                        !el.classList.contains('le-modal-overlay') &&
                        // Skip canvas and svg (usually not movable via CSS)
                        el.tagName !== 'CANVAS' &&
                        el.tagName !== 'SVG') {
                        elements.add(el);
                    }
                });
            } catch(e) {}
        });

        return Array.from(elements);
    }

    function enableEditMode() {
        if (isEditMode) return;
        isEditMode = true;

        initialStates.clear();
        selectedElements.clear();

        // Block all default browser actions
        setupEventBlocking();

        const elements = findEditableElements();
        elements.forEach(el => {
            registerElement(el);
        });

        document.addEventListener('mousemove', onDocumentMouseMove);
        document.addEventListener('mouseup', onDocumentMouseUp);
        document.addEventListener('keydown', onKeyDown);

        updateToolbar();
    }

    function registerElement(el) {
        if (initialStates.has(el)) return; // Already registered

        initialStates.set(el, {
            rect: getComputedRect(el),
            originalPosition: el.style.position,
            originalTop: el.style.top,
            originalLeft: el.style.left,
            originalWidth: el.style.width,
            originalHeight: el.style.height,
            originalTransform: el.style.transform
        });

        el.classList.add('le-editable');
        el.addEventListener('mousedown', onElementMouseDown);
    }

    function unregisterElement(el) {
        const state = initialStates.get(el);
        if (!state) return;

        el.classList.remove('le-editable', 'le-selected', 'le-changed');
        el.removeEventListener('mousedown', onElementMouseDown);

        // Restore original styles
        el.style.position = state.originalPosition;
        el.style.top = state.originalTop;
        el.style.left = state.originalLeft;
        el.style.width = state.originalWidth;
        el.style.height = state.originalHeight;
        el.style.transform = state.originalTransform;

        initialStates.delete(el);
        selectedElements.delete(el);
    }

    // Ungroup: make children editable instead of parent
    function ungroupElement(el) {
        const children = Array.from(el.children).filter(child => {
            const rect = child.getBoundingClientRect();
            return rect.width > 20 && rect.height > 15 &&
                   !child.classList.contains('le-toolbar') &&
                   !child.classList.contains('le-modal-overlay') &&
                   !child.classList.contains('le-resize-handle');
        });

        if (children.length === 0) {
            console.log('No children to ungroup');
            return;
        }

        // Unregister parent
        unregisterElement(el);

        // Register children
        children.forEach(child => {
            registerElement(child);
        });

        removeResizeHandles();
        updateToolbar();

        console.log(`Ungrouped: ${children.length} children now editable`);
    }

    // Group: make parent editable instead of children
    function groupElements(elements) {
        if (elements.length < 2) return;

        // Find common parent
        let parent = elements[0].parentElement;
        while (parent && !elements.every(el => parent.contains(el))) {
            parent = parent.parentElement;
        }

        if (!parent || parent === document.body) {
            console.log('Cannot find common parent');
            return;
        }

        // Unregister children
        elements.forEach(el => unregisterElement(el));

        // Register parent
        registerElement(parent);
        selectedElements.add(parent);
        parent.classList.add('le-selected');

        updateResizeHandles();
        updateToolbar();

        console.log(`Grouped into: ${getElementSelector(parent)}`);
    }

    function disableEditMode(revert = false) {
        if (!isEditMode) return;

        // Remove event blocking
        removeEventBlocking();

        initialStates.forEach((state, el) => {
            el.classList.remove('le-editable', 'le-selected', 'le-changed', 'le-has-comment');
            el.removeEventListener('mousedown', onElementMouseDown);

            if (revert) {
                el.style.position = state.originalPosition;
                el.style.top = state.originalTop;
                el.style.left = state.originalLeft;
                el.style.width = state.originalWidth;
                el.style.height = state.originalHeight;
                el.style.transform = state.originalTransform;
            }
        });

        document.removeEventListener('mousemove', onDocumentMouseMove);
        document.removeEventListener('mouseup', onDocumentMouseUp);
        document.removeEventListener('keydown', onKeyDown);

        removeResizeHandles();
        removeAllCommentBadges();
        removeCommentInput();
        removeDistanceIndicators();
        removeAllPinElements();
        removePinModeHint();
        removePinCommentInput();

        // Reset pin mode if active
        if (pinMode) {
            pinMode = false;
            document.body.classList.remove('le-pin-mode-active');
            document.removeEventListener('click', onPinClick, true);
        }

        initialStates.clear();
        selectedElements.clear();
        elementComments.clear();
        pins = [];
        nextPinId = 1;
        undoStack = [];
        redoStack = [];
        isEditMode = false;

        updateToolbar();
    }

    // ============================================
    // DRAG & RESIZE
    // ============================================

    function onElementMouseDown(e) {
        if (!isEditMode) return;
        if (e.target.classList.contains('le-resize-handle')) return;

        const el = e.currentTarget;
        e.preventDefault();
        e.stopPropagation();

        // Toggle selection with Ctrl/Cmd
        if (e.ctrlKey || e.metaKey) {
            if (selectedElements.has(el)) {
                selectedElements.delete(el);
                el.classList.remove('le-selected');
            } else {
                selectedElements.add(el);
                el.classList.add('le-selected');
            }
            updateResizeHandles();
            updateDistanceIndicators();
            updateToolbar();
            return;
        }

        // Single select
        if (!selectedElements.has(el)) {
            selectedElements.forEach(sel => sel.classList.remove('le-selected'));
            selectedElements.clear();
            selectedElements.add(el);
            el.classList.add('le-selected');
        }

        updateResizeHandles();
        updateDistanceIndicators();
        updateToolbar();

        // Save state for undo before drag starts
        saveStateForUndo(selectedElements);

        // Start drag
        const rect = el.getBoundingClientRect();
        dragState = {
            elements: Array.from(selectedElements),
            startX: e.clientX,
            startY: e.clientY,
            initialPositions: Array.from(selectedElements).map(sel => {
                const r = sel.getBoundingClientRect();
                return { el: sel, x: r.x, y: r.y };
            })
        };
    }

    function onDocumentMouseMove(e) {
        if (dragState) {
            const dx = e.clientX - dragState.startX;
            const dy = e.clientY - dragState.startY;

            dragState.initialPositions.forEach(({el, x, y}) => {
                // Make position absolute if not already
                const style = window.getComputedStyle(el);
                if (style.position === 'static') {
                    el.style.position = 'relative';
                }

                if (style.position === 'relative') {
                    el.style.left = dx + 'px';
                    el.style.top = dy + 'px';
                } else {
                    el.style.left = (x + dx) + 'px';
                    el.style.top = (y + dy) + 'px';
                }

                markAsChanged(el);
            });

            updateResizeHandles();
            updateAllCommentBadges();
            updateDistanceIndicators();
        }

        if (resizeState) {
            const dx = e.clientX - resizeState.startX;
            const dy = e.clientY - resizeState.startY;
            const el = resizeState.element;
            const dir = resizeState.direction;

            let newWidth = resizeState.initialWidth;
            let newHeight = resizeState.initialHeight;
            let newLeft = resizeState.initialLeft;
            let newTop = resizeState.initialTop;

            if (dir.includes('e')) newWidth += dx;
            if (dir.includes('w')) { newWidth -= dx; newLeft += dx; }
            if (dir.includes('s')) newHeight += dy;
            if (dir.includes('n')) { newHeight -= dy; newTop += dy; }

            el.style.width = Math.max(20, newWidth) + 'px';
            el.style.height = Math.max(20, newHeight) + 'px';

            if (dir.includes('w')) el.style.left = newLeft + 'px';
            if (dir.includes('n')) el.style.top = newTop + 'px';

            markAsChanged(el);
            updateResizeHandles();
            updateAllCommentBadges();
        }
    }

    function onDocumentMouseUp(e) {
        dragState = null;
        resizeState = null;
    }

    function onKeyDown(e) {
        if (!isEditMode) return;

        // Escape - cancel pin mode or edit mode
        if (e.key === 'Escape') {
            if (pinMode) {
                togglePinMode();
                return;
            }
            disableEditMode(true);
            return;
        }

        // Ctrl+Z - Undo
        if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
            e.preventDefault();
            undo();
            return;
        }

        // Ctrl+Y or Ctrl+Shift+Z - Redo
        if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
            e.preventDefault();
            redo();
            return;
        }

        // U - Ungroup selected element (show children as editable)
        if (e.key === 'u' || e.key === 'U') {
            e.preventDefault();
            if (selectedElements.size === 1) {
                const el = Array.from(selectedElements)[0];
                ungroupElement(el);
            }
            return;
        }

        // G - Group selected elements (select their common parent)
        if (e.key === 'g' || e.key === 'G') {
            e.preventDefault();
            if (selectedElements.size >= 2) {
                groupElements(Array.from(selectedElements));
            }
            return;
        }

        // C - Add comment to selected element
        if (e.key === 'c' || e.key === 'C') {
            e.preventDefault();
            if (selectedElements.size === 1) {
                const el = Array.from(selectedElements)[0];
                showCommentInput(el);
            }
            return;
        }

        // P - Toggle pin mode (for placing pins anywhere)
        if (e.key === 'p' || e.key === 'P') {
            e.preventDefault();
            togglePinMode();
            return;
        }

        // Delete / Backspace - exclude element from editing
        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            selectedElements.forEach(el => {
                unregisterElement(el);
            });
            removeResizeHandles();
            updateToolbar();
            return;
        }

        // Arrow keys - nudge
        if (selectedElements.size > 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            const delta = e.shiftKey ? 10 : 1;
            selectedElements.forEach(el => {
                const style = window.getComputedStyle(el);
                if (style.position === 'static') {
                    el.style.position = 'relative';
                    el.style.top = '0px';
                    el.style.left = '0px';
                }

                const currentTop = parseInt(el.style.top) || 0;
                const currentLeft = parseInt(el.style.left) || 0;

                if (e.key === 'ArrowUp') el.style.top = (currentTop - delta) + 'px';
                if (e.key === 'ArrowDown') el.style.top = (currentTop + delta) + 'px';
                if (e.key === 'ArrowLeft') el.style.left = (currentLeft - delta) + 'px';
                if (e.key === 'ArrowRight') el.style.left = (currentLeft + delta) + 'px';

                markAsChanged(el);
            });
            updateResizeHandles();
        }
    }

    function markAsChanged(el) {
        const initial = initialStates.get(el);
        if (initial) {
            const current = getComputedRect(el);
            if (rectsAreDifferent(initial.rect, current)) {
                el.classList.add('le-changed');
            } else {
                el.classList.remove('le-changed');
            }
        }
    }

    // ============================================
    // RESIZE HANDLES
    // ============================================

    function updateResizeHandles() {
        removeResizeHandles();

        if (selectedElements.size !== 1) return;

        const el = Array.from(selectedElements)[0];
        const rect = el.getBoundingClientRect();

        ['se', 'sw', 'ne', 'nw'].forEach(dir => {
            const handle = document.createElement('div');
            handle.className = `le-resize-handle ${dir}`;

            let x, y;
            if (dir.includes('e')) x = rect.right - 6;
            if (dir.includes('w')) x = rect.left - 6;
            if (dir.includes('s')) y = rect.bottom - 6;
            if (dir.includes('n')) y = rect.top - 6;

            handle.style.left = x + 'px';
            handle.style.top = y + 'px';

            handle.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                resizeState = {
                    element: el,
                    direction: dir,
                    startX: e.clientX,
                    startY: e.clientY,
                    initialWidth: rect.width,
                    initialHeight: rect.height,
                    initialLeft: parseInt(el.style.left) || rect.left,
                    initialTop: parseInt(el.style.top) || rect.top
                };
            });

            document.body.appendChild(handle);
        });
    }

    function removeResizeHandles() {
        document.querySelectorAll('.le-resize-handle').forEach(h => h.remove());
    }

    // ============================================
    // UNDO / REDO
    // ============================================

    function saveStateForUndo(elements) {
        const state = [];
        elements.forEach(el => {
            state.push({
                el,
                position: el.style.position,
                top: el.style.top,
                left: el.style.left,
                width: el.style.width,
                height: el.style.height
            });
        });

        undoStack.push(state);
        if (undoStack.length > MAX_UNDO) {
            undoStack.shift();
        }
        redoStack = []; // Clear redo on new action
    }

    function undo() {
        if (undoStack.length === 0) return;

        const state = undoStack.pop();

        // Save current state to redo
        const redoState = state.map(s => ({
            el: s.el,
            position: s.el.style.position,
            top: s.el.style.top,
            left: s.el.style.left,
            width: s.el.style.width,
            height: s.el.style.height
        }));
        redoStack.push(redoState);

        // Restore previous state
        state.forEach(s => {
            s.el.style.position = s.position;
            s.el.style.top = s.top;
            s.el.style.left = s.left;
            s.el.style.width = s.width;
            s.el.style.height = s.height;
            markAsChanged(s.el);
        });

        updateResizeHandles();
        updateAllCommentBadges();
        updateDistanceIndicators();
        updateToolbar();
    }

    function redo() {
        if (redoStack.length === 0) return;

        const state = redoStack.pop();

        // Save current state to undo
        const undoState = state.map(s => ({
            el: s.el,
            position: s.el.style.position,
            top: s.el.style.top,
            left: s.el.style.left,
            width: s.el.style.width,
            height: s.el.style.height
        }));
        undoStack.push(undoState);

        // Apply redo state
        state.forEach(s => {
            s.el.style.position = s.position;
            s.el.style.top = s.top;
            s.el.style.left = s.left;
            s.el.style.width = s.width;
            s.el.style.height = s.height;
            markAsChanged(s.el);
        });

        updateResizeHandles();
        updateAllCommentBadges();
        updateDistanceIndicators();
        updateToolbar();
    }

    // ============================================
    // DISTANCE INDICATORS
    // ============================================

    function updateDistanceIndicators() {
        removeDistanceIndicators();

        if (selectedElements.size !== 1) return;

        const el = Array.from(selectedElements)[0];
        const rect = el.getBoundingClientRect();

        // Find nearby elements
        const nearby = [];
        initialStates.forEach((state, other) => {
            if (other === el) return;
            const otherRect = other.getBoundingClientRect();

            // Check if reasonably close (within 300px)
            const dx = Math.abs(rect.left - otherRect.left);
            const dy = Math.abs(rect.top - otherRect.top);
            if (dx < 400 || dy < 400) {
                nearby.push({ el: other, rect: otherRect });
            }
        });

        // Show distances to closest elements (max 4)
        nearby.slice(0, 4).forEach(other => {
            showDistanceTo(rect, other.rect);
        });
    }

    function showDistanceTo(rect1, rect2) {
        // Calculate edge distances
        const distances = [];

        // Horizontal distance
        if (rect1.right < rect2.left) {
            // rect1 is left of rect2
            distances.push({
                type: 'h',
                value: Math.round(rect2.left - rect1.right),
                x1: rect1.right,
                x2: rect2.left,
                y: (rect1.top + rect1.bottom) / 2
            });
        } else if (rect2.right < rect1.left) {
            // rect2 is left of rect1
            distances.push({
                type: 'h',
                value: Math.round(rect1.left - rect2.right),
                x1: rect2.right,
                x2: rect1.left,
                y: (rect1.top + rect1.bottom) / 2
            });
        }

        // Vertical distance
        if (rect1.bottom < rect2.top) {
            // rect1 is above rect2
            distances.push({
                type: 'v',
                value: Math.round(rect2.top - rect1.bottom),
                y1: rect1.bottom,
                y2: rect2.top,
                x: (rect1.left + rect1.right) / 2
            });
        } else if (rect2.bottom < rect1.top) {
            // rect2 is above rect1
            distances.push({
                type: 'v',
                value: Math.round(rect1.top - rect2.bottom),
                y1: rect2.bottom,
                y2: rect1.top,
                x: (rect1.left + rect1.right) / 2
            });
        }

        // Draw distance lines
        distances.forEach(d => {
            if (d.value <= 0) return;

            const line = document.createElement('div');
            line.className = 'le-distance-line';

            const label = document.createElement('div');
            label.className = 'le-distance-label';
            label.textContent = d.value + 'px';

            if (d.type === 'h') {
                line.style.left = d.x1 + 'px';
                line.style.top = d.y + 'px';
                line.style.width = (d.x2 - d.x1) + 'px';
                line.style.height = '2px';

                label.style.left = ((d.x1 + d.x2) / 2 - 15) + 'px';
                label.style.top = (d.y - 18) + 'px';
            } else {
                line.style.left = d.x + 'px';
                line.style.top = d.y1 + 'px';
                line.style.width = '2px';
                line.style.height = (d.y2 - d.y1) + 'px';

                label.style.left = (d.x + 6) + 'px';
                label.style.top = ((d.y1 + d.y2) / 2 - 8) + 'px';
            }

            document.body.appendChild(line);
            document.body.appendChild(label);
        });
    }

    function removeDistanceIndicators() {
        document.querySelectorAll('.le-distance-line, .le-distance-label').forEach(el => el.remove());
    }

    // ============================================
    // PIN COMMENTS (for canvas/non-DOM areas)
    // ============================================

    function togglePinMode() {
        pinMode = !pinMode;

        if (pinMode) {
            document.body.classList.add('le-pin-mode-active');
            showPinModeHint();
            document.addEventListener('click', onPinClick, true);
        } else {
            document.body.classList.remove('le-pin-mode-active');
            removePinModeHint();
            document.removeEventListener('click', onPinClick, true);
        }

        updateToolbar();
    }

    function showPinModeHint() {
        removePinModeHint();
        const hint = document.createElement('div');
        hint.className = 'le-pin-mode-hint';
        hint.id = 'le-pin-hint';
        hint.textContent = '📌 Click anywhere to place a pin (Esc to cancel)';
        document.body.appendChild(hint);

        // Auto-hide after 2 seconds
        setTimeout(() => {
            const h = document.getElementById('le-pin-hint');
            if (h) h.style.opacity = '0.5';
        }, 2000);
    }

    function removePinModeHint() {
        const hint = document.getElementById('le-pin-hint');
        if (hint) hint.remove();
    }

    function onPinClick(e) {
        if (!pinMode || !isEditMode) return;

        // Don't place pins on our UI
        if (e.target.closest('.le-toolbar') ||
            e.target.closest('.le-modal-overlay') ||
            e.target.closest('.le-pin') ||
            e.target.closest('.le-pin-label')) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        // Create pin at click position
        const pin = {
            id: nextPinId++,
            x: e.clientX,
            y: e.clientY,
            comment: ''
        };

        pins.push(pin);
        renderPin(pin);

        // Exit pin mode after placing
        togglePinMode();

        // Show comment input for the new pin
        showPinCommentInput(pin);
    }

    function renderPin(pin) {
        // Remove existing pin element if any
        const existingPin = document.getElementById(`le-pin-${pin.id}`);
        if (existingPin) existingPin.remove();
        const existingLabel = document.getElementById(`le-pin-label-${pin.id}`);
        if (existingLabel) existingLabel.remove();

        // Create pin marker
        const pinEl = document.createElement('div');
        pinEl.className = 'le-pin';
        pinEl.id = `le-pin-${pin.id}`;
        pinEl.style.left = (pin.x - 12) + 'px';
        pinEl.style.top = (pin.y - 24) + 'px';

        const number = document.createElement('span');
        number.className = 'le-pin-number';
        number.textContent = pin.id;
        pinEl.appendChild(number);

        // Click to edit comment
        pinEl.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            showPinCommentInput(pin);
        });

        // Right-click to delete
        pinEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            removePin(pin.id);
        });

        document.body.appendChild(pinEl);

        // Create label if has comment
        if (pin.comment) {
            const label = document.createElement('div');
            label.className = 'le-pin-label';
            label.id = `le-pin-label-${pin.id}`;
            label.style.left = (pin.x + 16) + 'px';
            label.style.top = (pin.y - 10) + 'px';
            label.textContent = pin.comment;
            document.body.appendChild(label);
        }
    }

    function renderAllPins() {
        pins.forEach(pin => renderPin(pin));
    }

    function removeAllPinElements() {
        document.querySelectorAll('.le-pin, .le-pin-label').forEach(el => el.remove());
    }

    function removePin(id) {
        const index = pins.findIndex(p => p.id === id);
        if (index !== -1) {
            pins.splice(index, 1);
        }

        const pinEl = document.getElementById(`le-pin-${id}`);
        if (pinEl) pinEl.remove();
        const labelEl = document.getElementById(`le-pin-label-${id}`);
        if (labelEl) labelEl.remove();

        updateToolbar();
    }

    function showPinCommentInput(pin) {
        // Remove any existing input
        removePinCommentInput();

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'le-comment-input';
        input.id = 'le-pin-comment-input';
        input.placeholder = 'Describe what should change here... (Enter to save)';
        input.value = pin.comment || '';
        input.style.left = (pin.x + 20) + 'px';
        input.style.top = (pin.y - 40) + 'px';
        input.style.borderColor = '#ec4899';

        input.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                pin.comment = input.value.trim();
                renderPin(pin);
                removePinCommentInput();
                updateToolbar();
            } else if (e.key === 'Escape') {
                // If no comment was ever added, remove the pin
                if (!pin.comment) {
                    removePin(pin.id);
                }
                removePinCommentInput();
            }
        });

        input.addEventListener('blur', () => {
            setTimeout(() => {
                pin.comment = input.value.trim();
                if (!pin.comment) {
                    removePin(pin.id);
                } else {
                    renderPin(pin);
                }
                removePinCommentInput();
                updateToolbar();
            }, 100);
        });

        document.body.appendChild(input);
        input.focus();
    }

    function removePinCommentInput() {
        const input = document.getElementById('le-pin-comment-input');
        if (input) input.remove();
    }

    // ============================================
    // COMMENTS
    // ============================================

    function showCommentInput(el) {
        // Remove any existing input
        removeCommentInput();

        const rect = el.getBoundingClientRect();
        const existingComment = elementComments.get(el) || '';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'le-comment-input';
        input.placeholder = 'Add comment... (Enter to save, Esc to cancel)';
        input.value = existingComment;
        input.style.left = rect.left + 'px';
        input.style.top = (rect.top - 40) + 'px';

        input.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                const comment = input.value.trim();
                if (comment) {
                    setElementComment(el, comment);
                } else {
                    removeElementComment(el);
                }
                removeCommentInput();
                updateToolbar();
            } else if (e.key === 'Escape') {
                removeCommentInput();
            }
        });

        input.addEventListener('blur', () => {
            // Small delay to allow Enter to fire first
            setTimeout(() => removeCommentInput(), 100);
        });

        document.body.appendChild(input);
        input.focus();
        input.select();
    }

    function removeCommentInput() {
        document.querySelectorAll('.le-comment-input').forEach(i => i.remove());
    }

    function setElementComment(el, comment) {
        elementComments.set(el, comment);
        el.classList.add('le-has-comment');
        updateCommentBadge(el);
    }

    function removeElementComment(el) {
        elementComments.delete(el);
        el.classList.remove('le-has-comment');
        removeCommentBadge(el);
    }

    function updateCommentBadge(el) {
        removeCommentBadge(el);

        const comment = elementComments.get(el);
        if (!comment) return;

        const rect = el.getBoundingClientRect();
        const badge = document.createElement('div');
        badge.className = 'le-comment-badge';
        badge.textContent = '💬 ' + comment;
        badge.style.left = rect.left + 'px';
        badge.style.top = (rect.top - 28) + 'px';

        document.body.appendChild(badge);
        commentBadges.set(el, badge);
    }

    function removeCommentBadge(el) {
        const badge = commentBadges.get(el);
        if (badge) {
            badge.remove();
            commentBadges.delete(el);
        }
    }

    function updateAllCommentBadges() {
        elementComments.forEach((comment, el) => {
            updateCommentBadge(el);
        });
    }

    function removeAllCommentBadges() {
        commentBadges.forEach(badge => badge.remove());
        commentBadges.clear();
    }

    // ============================================
    // EXPORT
    // ============================================

    function getChanges() {
        const rawChanges = [];

        // Collect all changes first
        initialStates.forEach((initial, el) => {
            const current = getComputedRect(el);
            const comment = elementComments.get(el);
            const hasMoved = rectsAreDifferent(initial.rect, current);

            if (hasMoved || comment) {
                const change = {
                    el,
                    selector: getElementPath(el),
                    element: getElementDescription(el),
                    comment: comment || null,
                    moved: hasMoved,
                    before: {
                        x: Math.round(initial.rect.x),
                        y: Math.round(initial.rect.y),
                        width: Math.round(initial.rect.width),
                        height: Math.round(initial.rect.height)
                    },
                    after: {
                        x: Math.round(current.x),
                        y: Math.round(current.y),
                        width: Math.round(current.width),
                        height: Math.round(current.height)
                    },
                    delta: {
                        x: Math.round(current.x - initial.rect.x),
                        y: Math.round(current.y - initial.rect.y),
                        width: Math.round(current.width - initial.rect.width),
                        height: Math.round(current.height - initial.rect.height)
                    },
                    // Add computed styles for context
                    computedBefore: {
                        position: initial.rect.position,
                        display: initial.rect.display,
                        top: initial.rect.top,
                        left: initial.rect.left
                    }
                };

                // Generate CSS suggestions
                change.cssSuggestions = suggestCSS(change);

                rawChanges.push(change);
            }
        });

        // Filter cascaded changes (children that moved same as parent)
        const filteredChanges = rawChanges.filter(change => {
            if (!change.moved) return true; // Always keep comments
            if (change.delta.width !== 0 || change.delta.height !== 0) return true; // Keep if resized

            // Check if any ancestor has same delta
            let parent = change.el.parentElement;
            while (parent && parent !== document.body) {
                const parentChange = rawChanges.find(c => c.el === parent);
                if (parentChange && parentChange.moved) {
                    // Same delta = cascaded, skip this child
                    if (parentChange.delta.x === change.delta.x &&
                        parentChange.delta.y === change.delta.y) {
                        return false;
                    }
                }
                parent = parent.parentElement;
            }
            return true;
        });

        // Remove el reference before returning (not serializable)
        const elementChanges = filteredChanges.map(({ el, ...rest }) => rest);

        // Add pins with comments
        const pinChanges = pins
            .filter(p => p.comment)
            .map(p => ({
                type: 'pin',
                id: p.id,
                x: p.x,
                y: p.y,
                comment: p.comment
            }));

        return { elementChanges, pinChanges };
    }

    function groupChanges(changes) {
        // Group changes by similar delta for summary
        const groups = {};

        changes.forEach(change => {
            if (!change.moved) return;
            const key = `${change.delta.x},${change.delta.y},${change.delta.width},${change.delta.height}`;
            if (!groups[key]) {
                groups[key] = {
                    delta: change.delta,
                    items: []
                };
            }
            groups[key].items.push(change);
        });

        return Object.values(groups).filter(g => g.items.length > 1);
    }

    function generateReport(changesData, globalComment) {
        const { elementChanges, pinChanges } = changesData;
        const timestamp = new Date().toISOString();
        const url = window.location.href;

        const movedCount = elementChanges.filter(c => c.moved).length;
        const commentedCount = elementChanges.filter(c => c.comment).length;
        const pinCount = pinChanges.length;
        const groups = groupChanges(elementChanges);

        let report = `# Layout Changes Report

**URL:** ${url}
**Date:** ${timestamp}
**Summary:** ${movedCount} element(s) moved, ${commentedCount} element(s) with comments, ${pinCount} pin(s)

## User Comment

${globalComment || '_No comment provided_'}
`;

        // Add groups summary if there are any
        if (groups.length > 0) {
            report += `
## Similar Changes (grouped)

`;
            groups.forEach(group => {
                const d = group.delta;
                const deltaStr = [];
                if (d.x !== 0) deltaStr.push(`X ${d.x > 0 ? '+' : ''}${d.x}px`);
                if (d.y !== 0) deltaStr.push(`Y ${d.y > 0 ? '+' : ''}${d.y}px`);
                if (d.width !== 0) deltaStr.push(`W ${d.width > 0 ? '+' : ''}${d.width}px`);
                if (d.height !== 0) deltaStr.push(`H ${d.height > 0 ? '+' : ''}${d.height}px`);

                report += `**${group.items.length} elements:** ${deltaStr.join(', ')}
`;
                group.items.forEach(item => {
                    report += `- ${item.element}
`;
                });
                report += `
`;
            });
        }

        // Add pins section if there are any
        if (pinChanges.length > 0) {
            report += `## 📌 Pin Comments

These are comments attached to specific positions on the page (useful for canvas/3D areas):

`;
            pinChanges.forEach((pin, i) => {
                report += `### Pin ${pin.id} (at ${pin.x}, ${pin.y}px)

**📌 Comment:** ${pin.comment}

`;
            });
        }

        report += `## All Element Changes

`;

        elementChanges.forEach((change, i) => {
            const badge = change.moved && change.comment ? '🔄💬' :
                          change.moved ? '🔄' :
                          '💬';

            report += `### ${i + 1}. ${badge} ${change.element}

**Selector:** \`${change.selector}\`
`;

            if (change.comment) {
                report += `**💬 Comment:** ${change.comment}

`;
            }

            if (change.moved) {
                // Compact delta display
                const d = change.delta;
                const deltaStr = [];
                if (d.x !== 0) deltaStr.push(`X ${d.x > 0 ? '+' : ''}${d.x}`);
                if (d.y !== 0) deltaStr.push(`Y ${d.y > 0 ? '+' : ''}${d.y}`);
                if (d.width !== 0) deltaStr.push(`W ${d.width > 0 ? '+' : ''}${d.width}`);
                if (d.height !== 0) deltaStr.push(`H ${d.height > 0 ? '+' : ''}${d.height}`);

                report += `**Delta:** ${deltaStr.join(', ')}px
`;

                // Add computed styles context
                if (change.computedBefore) {
                    report += `**Context:** position: ${change.computedBefore.position}, display: ${change.computedBefore.display}
`;
                }

                // Add CSS suggestions
                if (change.cssSuggestions && change.cssSuggestions.length > 0) {
                    report += `**Suggested CSS:**
\`\`\`css
${change.selector.split(' > ').pop()} {
${change.cssSuggestions.map(s => `  ${s.property}: ${s.value}; /* ${s.reason} */`).join('\n')}
}
\`\`\`
`;
                }

                report += `
`;
            }
        });

        report += `## Raw Data (for AI)

\`\`\`json
${JSON.stringify({ url, timestamp, globalComment, elementChanges, pinChanges }, null, 2)}
\`\`\`

---

**AI Instructions:** Apply these layout changes to the source code.
- 🔄 = moved/resized → use the suggested CSS as starting point
- 💬 = has comment → follow the instruction
- 📌 = pin comment → this marks a location on the page (x,y coordinates) with instructions
- Check the context (position, display) to choose the right approach
- For 3D/canvas elements referenced by pins, adjust the corresponding Three.js/WebGL code
`;

        return report;
    }

    function showExportModal() {
        const changesData = getChanges();
        const { elementChanges, pinChanges } = changesData;
        const totalChanges = elementChanges.length + pinChanges.length;

        if (totalChanges === 0) {
            alert('No changes detected.\n\nMove/resize elements, add comments (C key), or place pins (P key).');
            return;
        }

        const movedCount = elementChanges.filter(c => c.moved).length;
        const commentedCount = elementChanges.filter(c => c.comment).length;
        const pinCount = pinChanges.length;

        const overlay = document.createElement('div');
        overlay.className = 'le-modal-overlay';

        const modal = document.createElement('div');
        modal.className = 'le-modal';

        modal.innerHTML = `
            <h2>💾 Export Layout Changes</h2>
            <p style="color: #9ca3af; margin-bottom: 16px;">
                🔄 ${movedCount} moved/resized | 💬 ${commentedCount} with comments | 📌 ${pinCount} pins<br>
                Add an overall comment (optional):
            </p>
            <textarea id="le-comment" placeholder="Example: Moved the toolbar to the right side, made the export button smaller..."></textarea>
            <h3 style="font-size: 14px; margin-bottom: 8px;">Preview:</h3>
            <pre id="le-preview"></pre>
            <div class="le-modal-buttons">
                <button class="le-btn le-btn-secondary" id="le-cancel">Cancel</button>
                <button class="le-btn le-btn-success" id="le-copy">📋 Copy to Clipboard</button>
                <button class="le-btn le-btn-primary" id="le-download">💾 Download File</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        const commentInput = modal.querySelector('#le-comment');
        const preview = modal.querySelector('#le-preview');

        function updatePreview() {
            const report = generateReport(changesData, commentInput.value);
            preview.textContent = report.substring(0, 1000) + (report.length > 1000 ? '\n...' : '');
        }

        commentInput.addEventListener('input', updatePreview);
        updatePreview();

        modal.querySelector('#le-cancel').onclick = () => overlay.remove();

        modal.querySelector('#le-copy').onclick = () => {
            const report = generateReport(changesData, commentInput.value);
            GM_setClipboard(report);
            alert('✅ Copied to clipboard!\n\nPaste it to Claude or save to a file.');
            overlay.remove();
        };

        modal.querySelector('#le-download').onclick = () => {
            const report = generateReport(changesData, commentInput.value);
            const blob = new Blob([report], { type: 'text/markdown' });
            const url = URL.createObjectURL(blob);
            const filename = `layout-changes-${Date.now()}.md`;

            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();

            URL.revokeObjectURL(url);

            GM_setClipboard(`Please read and apply layout changes from file: ${filename}`);
            alert(`✅ Downloaded: ${filename}\n\nClipboard contains prompt for Claude.`);
            overlay.remove();
        };

        overlay.onclick = (e) => {
            if (e.target === overlay) overlay.remove();
        };
    }

    // ============================================
    // TOOLBAR UI
    // ============================================

    let toolbar = null;
    let toolbarDragState = null;

    function createToolbar() {
        toolbar = document.createElement('div');
        toolbar.className = 'le-toolbar';

        // Make toolbar draggable
        toolbar.addEventListener('mousedown', onToolbarMouseDown);
        document.addEventListener('mousemove', onToolbarMouseMove);
        document.addEventListener('mouseup', onToolbarMouseUp);

        updateToolbar();
        document.body.appendChild(toolbar);
    }

    function onToolbarMouseDown(e) {
        // Only drag if clicking on toolbar itself or drag hint, not on buttons
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') {
            return;
        }

        toolbarDragState = {
            startX: e.clientX,
            startY: e.clientY,
            initialLeft: toolbar.offsetLeft,
            initialTop: toolbar.offsetTop
        };

        // Remove transform so we can use left/top
        toolbar.style.transform = 'none';
        toolbar.style.left = toolbar.offsetLeft + 'px';
        toolbar.classList.add('le-dragging');
    }

    function onToolbarMouseMove(e) {
        if (!toolbarDragState) return;

        const dx = e.clientX - toolbarDragState.startX;
        const dy = e.clientY - toolbarDragState.startY;

        toolbar.style.left = (toolbarDragState.initialLeft + dx) + 'px';
        toolbar.style.top = (toolbarDragState.initialTop + dy) + 'px';
    }

    function onToolbarMouseUp() {
        if (toolbarDragState) {
            toolbar.classList.remove('le-dragging');
            toolbarDragState = null;
        }
    }

    function updateToolbar() {
        if (!toolbar) return;

        const changesData = getChanges();
        const changesCount = changesData.elementChanges.length + changesData.pinChanges.length;
        const selectedCount = selectedElements.size;
        const commentsCount = elementComments.size;
        const pinsCount = pins.filter(p => p.comment).length;

        if (!isEditMode) {
            toolbar.innerHTML = `
                <span class="le-toolbar-drag-hint" title="Drag to move">⋮⋮</span>
                <button class="le-btn le-btn-primary" id="le-start">✏️ Edit Layout</button>
                <span class="le-status">v0.9</span>
            `;
            toolbar.querySelector('#le-start').onclick = enableEditMode;
        } else {
            let hint = '';
            if (pinMode) {
                hint = 'Click anywhere to place pin | Esc=cancel';
            } else if (selectedCount === 0) {
                hint = 'Click to select | P=pin | Alt+Click = add any';
            } else if (selectedCount === 1) {
                hint = 'C=comment | U=ungroup | P=pin';
            } else {
                hint = 'G=group | Del=remove';
            }

            // Check if selected element has comment
            let hasComment = false;
            if (selectedCount === 1) {
                const el = Array.from(selectedElements)[0];
                hasComment = elementComments.has(el);
            }

            toolbar.innerHTML = `
                <span class="le-toolbar-drag-hint" title="Drag to move">⋮⋮</span>
                <span class="le-status">${initialStates.size} el | ${selectedCount} sel | ${changesCount} mod | 💬${commentsCount} | 📌${pinsCount}</span>
                <span class="le-status" style="color: #60a5fa; font-size: 11px;">${hint}</span>
                <button class="le-btn le-btn-secondary" id="le-pin" style="background: ${pinMode ? '#ec4899' : '#4b5563'};" title="Place pin (P)">📌</button>
                ${selectedCount === 1 ? `<button class="le-btn le-btn-secondary" id="le-comment" style="background: ${hasComment ? '#a855f7' : '#4b5563'};" title="Add comment (C)">💬</button>` : ''}
                ${selectedCount === 1 ? '<button class="le-btn le-btn-secondary" id="le-ungroup" title="Ungroup (U)">⊞</button>' : ''}
                ${selectedCount >= 2 ? '<button class="le-btn le-btn-secondary" id="le-group" title="Group (G)">⊟</button>' : ''}
                <button class="le-btn le-btn-success" id="le-save" title="Save changes">💾 ${changesCount}</button>
                <button class="le-btn le-btn-danger" id="le-cancel" title="Cancel (Esc)">✕</button>
            `;

            toolbar.querySelector('#le-save').onclick = showExportModal;
            toolbar.querySelector('#le-cancel').onclick = () => disableEditMode(true);

            const pinBtn = toolbar.querySelector('#le-pin');
            if (pinBtn) {
                pinBtn.onclick = () => togglePinMode();
            }

            const commentBtn = toolbar.querySelector('#le-comment');
            if (commentBtn) {
                commentBtn.onclick = () => {
                    const el = Array.from(selectedElements)[0];
                    showCommentInput(el);
                };
            }

            const ungroupBtn = toolbar.querySelector('#le-ungroup');
            if (ungroupBtn) {
                ungroupBtn.onclick = () => {
                    const el = Array.from(selectedElements)[0];
                    ungroupElement(el);
                };
            }

            const groupBtn = toolbar.querySelector('#le-group');
            if (groupBtn) {
                groupBtn.onclick = () => {
                    groupElements(Array.from(selectedElements));
                };
            }
        }
    }

    // ============================================
    // INIT
    // ============================================

    function init() {
        // Inject styles
        const styleEl = document.createElement('style');
        styleEl.textContent = STYLES;
        document.head.appendChild(styleEl);

        // Create toolbar
        createToolbar();

        console.log('Layout Editor loaded. Click "Edit Layout" to start.');
    }

    // Wait for DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
