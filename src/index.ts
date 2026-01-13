/**
 * NodePrint - Main Entry Point
 *
 * Web service for designing printable frame structures using:
 * - Rods (cylindrical structural elements)
 * - 3D-printed connectors (auto-generated joints)
 * - Panels (flat surfaces between rods)
 *
 * Built on SKELCAD Engine - all geometry operations use Engine API.
 */

// Types
export * from './types';

// Services (Engine API integration)
export * from './services';

// Stores (Zustand state management)
export * from './stores';
