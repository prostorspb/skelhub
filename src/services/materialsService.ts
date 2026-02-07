/**
 * Materials Service - Legacy Facade
 *
 * This file re-exports from modular materials service for backwards compatibility.
 * New code should import directly from 'services/materials' instead.
 *
 * @deprecated Import from 'services/materials' instead
 *
 * Migration:
 *   // Old (deprecated)
 *   import { getMaterials } from '../services/materialsService';
 *
 *   // New (preferred)
 *   import { getMaterials } from '../services/materials';
 */

// Re-export everything from modular service
export * from './materials';

// Also export getLocalizedText which is commonly used
export { getLocalizedText } from './materials';
