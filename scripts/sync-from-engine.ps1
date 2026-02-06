# DEPRECATED: This script is no longer needed
#
# With the introduction of @nodeprint/engine package and EngineProvider,
# components should be imported directly from the engine package instead
# of being synced manually.
#
# Migration guide:
# 1. Use EngineProvider to wrap your app (src/App.tsx)
# 2. Import components from @nodeprint/engine
# 3. Use feature flags to toggle between local and engine components
#
# See: src/components/viewport/EngineSwitcher.tsx
# See: src/config/featureFlags.ts
#
# To enable engine components:
#   VITE_FF_USE_ENGINE_PROVIDER=true
#   VITE_FF_USE_ENGINE_NODE_MESH=true
#   VITE_FF_USE_ENGINE_EDGE_MESH=true
#   VITE_FF_USE_ENGINE_REINFORCEMENT_TOOL=true

Write-Host ""
Write-Host "========================================" -ForegroundColor Yellow
Write-Host "  DEPRECATED: sync-from-engine.ps1     " -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow
Write-Host ""
Write-Host "This script is no longer needed!" -ForegroundColor Red
Write-Host ""
Write-Host "With @nodeprint/engine integration, components are now:" -ForegroundColor Cyan
Write-Host "  - Imported directly from '@nodeprint/engine'" -ForegroundColor White
Write-Host "  - Controlled via feature flags in featureFlags.ts" -ForegroundColor White
Write-Host "  - Wrapped with EngineProvider for dependency injection" -ForegroundColor White
Write-Host ""
Write-Host "To migrate:" -ForegroundColor Cyan
Write-Host "  1. Enable USE_ENGINE_PROVIDER flag" -ForegroundColor White
Write-Host "  2. Enable specific component flags (USE_ENGINE_NODE_MESH, etc.)" -ForegroundColor White
Write-Host "  3. Use SwitchableNodeMesh, SwitchableEdgeMesh, etc." -ForegroundColor White
Write-Host ""
Write-Host "See: src/components/viewport/EngineSwitcher.tsx" -ForegroundColor Yellow
Write-Host ""
