/**
 * Thingi10K Semantic Search Service
 *
 * Uses CLIP embeddings to find 3D models matching text queries.
 *
 * Data files (in src/data/):
 * - thingi10k-embeddings.bin: Binary Float32 embeddings (9997 x 512)
 * - thingi10k-metadata.json: Model metadata (file IDs, names, categories)
 */

import { pipeline, env, type FeatureExtractionPipeline } from '@xenova/transformers';

// Configure transformers.js
env.allowLocalModels = true;
env.allowRemoteModels = true; // Enable remote as fallback
env.localModelPath = '/models/';
// Use browser cache for model weights
env.useBrowserCache = true;

// Types
export interface ModelMetadata {
  id: string;
  local: boolean;
  name?: string;
  cat?: string;
  sub?: string;
  tags?: string[];
}

export interface SearchResult {
  fileId: string;
  score: number;
  name?: string;
  category?: string;
  hasLocalFile: boolean;
}

interface Thingi10KIndex {
  version: number;
  embedding_model: string;
  embedding_dim: number;
  total_models: number;
  models: ModelMetadata[];
}

// Constants
const EMBEDDINGS_URL = '/data/thingi10k-embeddings.bin';
const METADATA_URL = '/data/thingi10k-metadata.json';
const RAW_MESHES_PATH = '/Thingi10K/raw_meshes';

// For loading model - check multiple extensions
const MODEL_EXTENSIONS = ['stl', 'obj', 'ply', 'off'];

// State
let embeddings: Float32Array | null = null;
let metadata: Thingi10KIndex | null = null;
let embeddingDim = 512;
let clipPipeline: FeatureExtractionPipeline | null = null;
let initPromise: Promise<void> | null = null;

// Light init promise (metadata only)
let lightInitPromise: Promise<void> | null = null;

/**
 * Light initialization - loads only metadata (for keyword search fallback).
 * Does not load CLIP model or embeddings.
 */
export async function initThingi10kLight(): Promise<void> {
  if (metadata) return; // Already loaded
  if (lightInitPromise) return lightInitPromise;

  lightInitPromise = (async () => {
    try {
      console.log('[Thingi10K] Light init - loading metadata...');
      const metaResponse = await fetch(METADATA_URL);
      if (!metaResponse.ok) {
        throw new Error(`Failed to load metadata: ${metaResponse.status}`);
      }
      const metaText = await metaResponse.text();
      metadata = JSON.parse(metaText);
      embeddingDim = metadata!.embedding_dim;
      console.log(`[Thingi10K] Loaded ${metadata!.total_models} models metadata`);
    } catch (error) {
      lightInitPromise = null;
      throw error;
    }
  })();

  return lightInitPromise;
}

/**
 * Full initialization - loads embeddings, metadata, and CLIP model.
 * Use this for semantic search capability.
 */
export async function initThingi10k(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      console.log('[Thingi10K] Initializing...');

      // Load metadata first (smaller)
      console.log('[Thingi10K] Loading metadata...');
      const metaResponse = await fetch(METADATA_URL);
      if (!metaResponse.ok) {
        throw new Error(`Failed to load metadata: ${metaResponse.status} ${metaResponse.statusText}`);
      }
      const metaText = await metaResponse.text();
      try {
        metadata = JSON.parse(metaText);
      } catch {
        console.error('[Thingi10K] Metadata parse error. First 100 chars:', metaText.substring(0, 100));
        throw new Error('Invalid metadata JSON');
      }
      embeddingDim = metadata!.embedding_dim;
      console.log(`[Thingi10K] Loaded ${metadata!.total_models} models metadata`);

      // Load binary embeddings
      console.log('[Thingi10K] Loading embeddings...');
      const embResponse = await fetch(EMBEDDINGS_URL);
      if (!embResponse.ok) {
        throw new Error(`Failed to load embeddings: ${embResponse.status} ${embResponse.statusText}`);
      }
      const buffer = await embResponse.arrayBuffer();

      // Parse header: uint32 num_models, uint32 embedding_dim
      const header = new DataView(buffer);
      const numModels = header.getUint32(0, true);
      const dim = header.getUint32(4, true);
      console.log(`[Thingi10K] Embeddings: ${numModels} x ${dim}`);

      // Extract embeddings (skip 8-byte header)
      embeddings = new Float32Array(buffer, 8);
      console.log(`[Thingi10K] Loaded ${embeddings.length / dim} embeddings`);

      // Initialize CLIP text encoder
      console.log('[Thingi10K] Loading CLIP model (this may take a while on first load)...');
      try {
        // Try local model first, then remote
        const modelId = '/models/Xenova/clip-vit-base-patch32';
        console.log(`[Thingi10K] Trying to load from: ${modelId}`);

        clipPipeline = await pipeline(
          'feature-extraction',
          modelId,
          {
            quantized: true,
            local_files_only: true, // Force local files
            progress_callback: (progress: { status: string; file?: string; progress?: number }) => {
              if (progress.status === 'download' && progress.file) {
                const pct = progress.progress ? Math.round(progress.progress) : 0;
                console.log(`[Thingi10K] Loading ${progress.file}: ${pct}%`);
              } else if (progress.status === 'ready') {
                console.log('[Thingi10K] Model ready');
              } else {
                console.log(`[Thingi10K] Model status: ${progress.status}`);
              }
            }
          }
        );
        console.log('[Thingi10K] CLIP model loaded');
      } catch (clipError) {
        console.error('[Thingi10K] CLIP model load error:', clipError);
        // Provide more helpful error message
        const errMsg = clipError instanceof Error ? clipError.message : String(clipError);
        if (errMsg.includes('<!DOCTYPE') || errMsg.includes('Unexpected token')) {
          throw new Error('Cannot load CLIP model. Please check the model files are available.');
        }
        throw new Error(`Failed to load CLIP model: ${errMsg}`);
      }

      console.log('[Thingi10K] Ready!');
    } catch (error) {
      // Reset state on error so retry is possible
      initPromise = null;
      throw error;
    }
  })();

  return initPromise;
}

/**
 * Check if service is initialized.
 */
export function isInitialized(): boolean {
  return embeddings !== null && metadata !== null && clipPipeline !== null;
}

/**
 * Encode text query using CLIP.
 */
async function encodeText(query: string): Promise<Float32Array> {
  if (!clipPipeline) throw new Error('CLIP not initialized');

  const output = await clipPipeline(query, {
    pooling: 'mean',
    normalize: true,
  });

  // Extract and normalize the embedding
  const embedding = new Float32Array(output.data);
  return normalizeVector(embedding);
}

/**
 * Normalize a vector to unit length.
 */
function normalizeVector(vec: Float32Array): Float32Array {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);

  const result = new Float32Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    result[i] = vec[i] / norm;
  }
  return result;
}

/**
 * Compute cosine similarity between query embedding and all model embeddings.
 * Returns indices sorted by similarity (descending).
 */
function computeSimilarities(
  queryEmbedding: Float32Array,
  excludeIds: Set<string> = new Set()
): Array<{ index: number; score: number }> {
  if (!embeddings || !metadata) throw new Error('Not initialized');

  const numModels = metadata.total_models;
  const scores: Array<{ index: number; score: number }> = [];

  for (let i = 0; i < numModels; i++) {
    // Skip excluded models
    if (excludeIds.has(metadata.models[i].id)) continue;

    // Compute dot product (embeddings are already normalized)
    let score = 0;
    const offset = i * embeddingDim;
    for (let j = 0; j < embeddingDim; j++) {
      score += queryEmbedding[j] * embeddings[offset + j];
    }

    scores.push({ index: i, score });
  }

  // Sort by score descending
  scores.sort((a, b) => b.score - a.score);

  return scores;
}

/**
 * Simple keyword-based search as fallback when CLIP is unavailable.
 * Searches model names and categories for matching terms.
 * Falls back to random selection if no keyword matches.
 */
function keywordSearch(
  query: string,
  limit: number,
  excludeIds: Set<string>
): SearchResult[] {
  if (!metadata) return [];

  const queryLower = query.toLowerCase();
  const queryTerms = queryLower.split(/\s+/).filter(t => t.length > 2);

  const scored: Array<{ model: ModelMetadata; score: number }> = [];
  const localModels: ModelMetadata[] = [];

  for (const model of metadata.models) {
    if (excludeIds.has(model.id)) continue;
    if (!model.local) continue; // Only include models with local files

    localModels.push(model);

    let score = 0;
    const nameLower = (model.name || '').toLowerCase();
    const catLower = (model.cat || '').toLowerCase();
    const subLower = (model.sub || '').toLowerCase();
    const tagsLower = (model.tags || []).map(t => t.toLowerCase());

    // Exact match in name (highest score)
    if (nameLower.includes(queryLower)) {
      score += 10;
    }

    // Exact match in category
    if (catLower.includes(queryLower) || subLower.includes(queryLower)) {
      score += 5;
    }

    // Exact match in tags
    if (tagsLower.some(tag => tag.includes(queryLower) || queryLower.includes(tag))) {
      score += 7;
    }

    // Term matching
    for (const term of queryTerms) {
      if (nameLower.includes(term)) score += 3;
      if (catLower.includes(term)) score += 2;
      if (subLower.includes(term)) score += 1;
      // Tag term matching
      if (tagsLower.some(tag => tag.includes(term))) score += 4;
    }

    if (score > 0) {
      scored.push({ model, score });
    }
  }

  // If we found keyword matches, use them
  if (scored.length > 0) {
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(({ model, score }) => ({
      fileId: model.id,
      score: score / 10,
      name: model.name,
      category: model.cat,
      hasLocalFile: model.local,
    }));
  }

  // Fallback: return random local models (for demo purposes)
  // This allows the feature to work even without names in metadata
  console.log(`[Thingi10K] No keyword matches, returning random local models`);
  const shuffled = localModels.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, limit).map((model, i) => ({
    fileId: model.id,
    score: 1 - i * 0.01, // Decreasing pseudo-score
    name: model.name || `Model ${model.id}`,
    category: model.cat,
    hasLocalFile: model.local,
  }));
}

/**
 * Search for models matching a text query.
 * Uses CLIP embeddings if available, falls back to keyword search.
 *
 * @param query - Text description of what to find
 * @param limit - Maximum number of results
 * @param excludeIds - Model IDs to exclude from results
 * @returns Array of search results sorted by relevance
 */
export async function searchModels(
  query: string,
  limit = 50,
  excludeIds: Set<string> = new Set()
): Promise<SearchResult[]> {
  // Ensure metadata is loaded (but CLIP may fail)
  await initThingi10kLight();

  if (!metadata) throw new Error('Metadata not loaded');

  console.log(`[Thingi10K] Searching: "${query}"`);

  // Try CLIP-based search first if available
  if (clipPipeline && embeddings) {
    try {
      const queryEmbedding = await encodeText(query);
      const similarities = computeSimilarities(queryEmbedding, excludeIds);

      const results: SearchResult[] = [];
      for (let i = 0; i < Math.min(limit, similarities.length); i++) {
        const { index, score } = similarities[i];
        const model = metadata.models[index];
        if (!model.local) continue; // Skip models without local files

        results.push({
          fileId: model.id,
          score,
          name: model.name,
          category: model.cat,
          hasLocalFile: model.local,
        });

        if (results.length >= limit) break;
      }

      console.log(`[Thingi10K] CLIP search found ${results.length} results, top score: ${results[0]?.score.toFixed(3)}`);
      return results;
    } catch (e) {
      console.warn('[Thingi10K] CLIP search failed, using keyword fallback:', e);
    }
  }

  // Fallback to keyword search
  console.log('[Thingi10K] Using keyword search');
  const results = keywordSearch(query, limit, excludeIds);
  console.log(`[Thingi10K] Keyword search found ${results.length} results`);

  return results;
}

/**
 * Get the path to a model file (tries multiple extensions).
 */
export function getModelPath(fileId: string, ext = 'stl'): string {
  return `${RAW_MESHES_PATH}/${fileId}.${ext}`;
}

/**
 * Load model file as ArrayBuffer.
 * Tries STL first, then other supported formats.
 */
export async function loadModel(fileId: string): Promise<ArrayBuffer> {
  // Try each extension
  for (const ext of MODEL_EXTENSIONS) {
    const modelPath = getModelPath(fileId, ext);
    try {
      const response = await fetch(modelPath);
      if (response.ok) {
        console.log(`[Thingi10K] Loaded ${fileId}.${ext}`);
        return response.arrayBuffer();
      }
    } catch {
      // Try next extension
    }
  }

  throw new Error(`Failed to load model: ${fileId}`);
}

/**
 * Get model metadata by file ID.
 */
export function getModelMetadata(fileId: string): ModelMetadata | undefined {
  return metadata?.models.find((m) => m.id === fileId);
}
