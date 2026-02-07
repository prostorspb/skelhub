/**
 * Materials Agent Service
 *
 * AI-powered agent for product discovery, price tracking,
 * and deduplication in the materials catalog.
 */

import { getSupabase, isSupabaseConfigured } from './supabaseClient';
import type {
  AgentSession,
  AgentSessionLog,
  AgentTool,
  AgentTaskParams,
} from '../types/materials';

// ============================================
// Helpers
// ============================================

function getSupabaseClient() {
  const client = getSupabase();
  if (!client) throw new Error('Supabase not configured');
  return client;
}

// ============================================
// Types
// ============================================

interface ProductSearchResult {
  name: string;
  url: string;
  price: number;
  currency: string;
  imageUrl?: string;
  externalId: string;
}

// ============================================
// Session Management
// ============================================

/** Create a new agent session */
export async function createSession(
  taskType: string,
  taskParams: Record<string, unknown>
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  const { data: { user } } = await getSupabaseClient().auth.getUser();

  const { data, error } = await getSupabaseClient()
    .from('agent_sessions')
    .insert({
      task_type: taskType,
      task_params: taskParams,
      status: 'running',
      started_at: new Date().toISOString(),
      initiated_by: user?.id || null,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create agent session:', error);
    return null;
  }

  return data.id;
}

/** Update session status */
export async function updateSessionStatus(
  sessionId: string,
  status: 'running' | 'completed' | 'failed' | 'cancelled',
  result?: Record<string, unknown>,
  errorMessage?: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const updates: Record<string, unknown> = { status };

  if (status === 'completed' || status === 'failed') {
    updates.completed_at = new Date().toISOString();
  }
  if (result) {
    updates.result = result;
  }
  if (errorMessage) {
    updates.error_message = errorMessage;
  }

  await getSupabaseClient()
    .from('agent_sessions')
    .update(updates)
    .eq('id', sessionId);
}

/** Update session stats */
export async function updateSessionStats(
  sessionId: string,
  processed: number,
  created: number,
  updated: number
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  await getSupabaseClient()
    .from('agent_sessions')
    .update({
      items_processed: processed,
      items_created: created,
      items_updated: updated,
    })
    .eq('id', sessionId);
}

/** Log session activity */
export async function logSession(
  sessionId: string,
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  data?: Record<string, unknown>,
  toolId?: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  await getSupabaseClient()
    .from('agent_session_logs')
    .insert({
      session_id: sessionId,
      level,
      message,
      data,
      tool_id: toolId,
    });
}

/** Get session by ID */
export async function getSession(sessionId: string): Promise<AgentSession | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('agent_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    console.error('Failed to get session:', error);
    return null;
  }

  return toCamelCase<AgentSession>(data);
}

/** Get session logs */
export async function getSessionLogs(sessionId: string): Promise<AgentSessionLog[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('agent_session_logs')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Failed to get session logs:', error);
    return [];
  }

  return (data || []).map((row) => toCamelCase<AgentSessionLog>(row));
}

// ============================================
// Tools
// ============================================

/** Get available tools */
export async function getTools(): Promise<AgentTool[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('agent_tools')
    .select('*')
    .eq('status', 'active');

  if (error) {
    console.error('Failed to get tools:', error);
    return [];
  }

  return (data || []).map((row) => toCamelCase<AgentTool>(row));
}

/** Get tool by code */
export async function getTool(code: string): Promise<AgentTool | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('agent_tools')
    .select('*')
    .eq('code', code)
    .single();

  if (error) {
    console.error('Failed to get tool:', error);
    return null;
  }

  return toCamelCase<AgentTool>(data);
}

// ============================================
// Tool Handlers
// ============================================

/** Search products using external APIs/scraping */
async function searchProducts(
  _marketplaceCode: string,
  _query: string,
  _sessionId: string
): Promise<ProductSearchResult[]> {
  // TODO: Implement actual marketplace API integration
  // This is a placeholder that would connect to:
  // - Ozon API
  // - Wildberries scraper
  // - AliExpress affiliate API
  // - Amazon Product Advertising API

  console.warn('Product search not yet implemented');
  return [];
}

/** Parse product page to extract details */
async function parseProductPage(
  _url: string,
  _sessionId: string
): Promise<ProductSearchResult | null> {
  // TODO: Implement URL parsing
  // Would use puppeteer/playwright for scraping

  console.warn('Product page parsing not yet implemented');
  return null;
}

/** Generate text embedding for deduplication */
async function generateEmbedding(_text: string): Promise<number[] | null> {
  // TODO: Call embedding API (OpenAI, local model, etc.)
  // Returns 384-dimensional vector for similarity matching

  console.warn('Embedding generation not yet implemented');
  return null;
}

/** Find similar products using embeddings */
async function findSimilarProducts(
  embedding: number[],
  threshold = 0.85
): Promise<Array<{ productId: string; similarity: number }>> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient().rpc('find_similar_products', {
    p_embedding: embedding,
    p_threshold: threshold,
    p_limit: 10,
  });

  if (error) {
    console.error('Failed to find similar products:', error);
    return [];
  }

  return data || [];
}

// ============================================
// Task Execution
// ============================================

/** Execute agent task */
export async function executeTask(params: AgentTaskParams): Promise<string | null> {
  const sessionId = await createSession(params.taskType, params.params);
  if (!sessionId) return null;

  try {
    await logSession(sessionId, 'info', `Starting task: ${params.taskType}`, params.params);

    switch (params.taskType) {
      case 'find_products':
        await executeFindProducts(sessionId, params.params);
        break;

      case 'update_prices':
        await executeUpdatePrices(sessionId, params.params);
        break;

      case 'deduplicate':
        await executeDeduplicate(sessionId, params.params);
        break;

      case 'parse_url':
        await executeParseUrl(sessionId, params.params);
        break;

      default:
        throw new Error(`Unknown task type: ${params.taskType}`);
    }

    await updateSessionStatus(sessionId, 'completed');
    await logSession(sessionId, 'info', 'Task completed successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    await updateSessionStatus(sessionId, 'failed', undefined, message);
    await logSession(sessionId, 'error', `Task failed: ${message}`);
  }

  return sessionId;
}

/** Find products task */
async function executeFindProducts(
  sessionId: string,
  params: Record<string, unknown>
): Promise<void> {
  const { marketplaceCode, query, materialProfileId } = params as {
    marketplaceCode: string;
    query: string;
    materialProfileId?: string;
  };

  await logSession(sessionId, 'info', `Searching for: ${query} on ${marketplaceCode}`);

  const results = await searchProducts(marketplaceCode, query, sessionId);
  let created = 0;
  let updated = 0;

  for (const result of results) {
    // Check if product already exists
    const { data: existing } = await getSupabaseClient()
      .from('products')
      .select('id')
      .eq('external_id', result.externalId)
      .single();

    if (existing) {
      // Update price
      await addPrice(existing.id, result.price, result.currency);
      updated++;
    } else {
      // Create new product
      const { data: marketplace } = await getSupabaseClient()
        .from('marketplaces')
        .select('id')
        .eq('code', marketplaceCode)
        .single();

      if (marketplace) {
        // Generate embedding for name
        const embedding = await generateEmbedding(result.name);

        const { data: newProduct } = await getSupabaseClient()
          .from('products')
          .insert({
            material_profile_id: materialProfileId,
            marketplace_id: marketplace.id,
            external_id: result.externalId,
            name: result.name,
            url: result.url,
            thumbnail_url: result.imageUrl,
            image_urls: result.imageUrl ? [result.imageUrl] : [],
            status: 'active',
            name_embedding: embedding,
          })
          .select('id')
          .single();

        if (newProduct) {
          await addPrice(newProduct.id, result.price, result.currency);
          created++;
        }
      }
    }

    await updateSessionStats(sessionId, results.indexOf(result) + 1, created, updated);
  }

  await logSession(sessionId, 'info', `Found ${results.length} products, created ${created}, updated ${updated}`);
}

/** Update prices task */
async function executeUpdatePrices(
  sessionId: string,
  params: Record<string, unknown>
): Promise<void> {
  const { marketplaceId, olderThanDays = 1 } = params as {
    marketplaceId?: string;
    olderThanDays?: number;
  };

  await logSession(sessionId, 'info', `Updating prices older than ${olderThanDays} days`);

  // Get products that need price update
  let query = getSupabaseClient()
    .from('products')
    .select('id, url, external_id, marketplace_id')
    .eq('status', 'active');

  if (marketplaceId) {
    query = query.eq('marketplace_id', marketplaceId);
  }

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
  query = query.lt('last_checked_at', cutoffDate.toISOString());

  const { data: products } = await query.limit(100);

  if (!products?.length) {
    await logSession(sessionId, 'info', 'No products need price update');
    return;
  }

  let processed = 0;
  let updated = 0;

  for (const product of products) {
    // Parse product page to get current price
    const details = await parseProductPage(product.url, sessionId);

    if (details) {
      await addPrice(product.id, details.price, details.currency);
      await getSupabaseClient()
        .from('products')
        .update({ last_checked_at: new Date().toISOString() })
        .eq('id', product.id);
      updated++;
    }

    processed++;
    await updateSessionStats(sessionId, processed, 0, updated);
  }

  await logSession(sessionId, 'info', `Processed ${processed} products, updated ${updated} prices`);
}

/** Deduplicate products task */
async function executeDeduplicate(
  sessionId: string,
  params: Record<string, unknown>
): Promise<void> {
  const { threshold = 0.85 } = params as { threshold?: number };

  await logSession(sessionId, 'info', `Finding duplicate products with threshold ${threshold}`);

  // Get products without analogue groups
  const { data: products } = await getSupabaseClient()
    .from('products')
    .select('id, name, name_embedding')
    .eq('status', 'active')
    .is('name_embedding', 'not.null')
    .limit(100);

  if (!products?.length) {
    await logSession(sessionId, 'info', 'No products to deduplicate');
    return;
  }

  let processed = 0;
  let created = 0;

  for (const product of products) {
    if (!product.name_embedding) continue;

    // Find similar products
    const similar = await findSimilarProducts(product.name_embedding, threshold);

    if (similar.length > 1) {
      // Create analogue group
      const groupId = crypto.randomUUID();

      for (const match of similar) {
        await getSupabaseClient()
          .from('product_analogues')
          .insert({
            analogue_group_id: groupId,
            product_id: match.productId,
            similarity_score: match.similarity,
          });
      }

      created++;
      await logSession(sessionId, 'debug', `Created analogue group with ${similar.length} products`);
    }

    processed++;
    await updateSessionStats(sessionId, processed, created, 0);
  }

  await logSession(sessionId, 'info', `Processed ${processed} products, created ${created} analogue groups`);
}

/** Parse URL task */
async function executeParseUrl(
  sessionId: string,
  params: Record<string, unknown>
): Promise<void> {
  const { url, materialProfileId } = params as {
    url: string;
    materialProfileId?: string;
  };

  await logSession(sessionId, 'info', `Parsing URL: ${url}`);

  const details = await parseProductPage(url, sessionId);

  if (!details) {
    throw new Error('Failed to parse product page');
  }

  // Detect marketplace from URL
  let marketplaceCode = 'unknown';
  if (url.includes('ozon.ru')) marketplaceCode = 'ozon';
  else if (url.includes('wildberries.ru')) marketplaceCode = 'wildberries';
  else if (url.includes('aliexpress.com')) marketplaceCode = 'aliexpress';
  else if (url.includes('amazon.com')) marketplaceCode = 'amazon_us';

  const { data: marketplace } = await getSupabaseClient()
    .from('marketplaces')
    .select('id')
    .eq('code', marketplaceCode)
    .single();

  if (!marketplace) {
    throw new Error(`Unknown marketplace for URL: ${url}`);
  }

  // Generate embedding
  const embedding = await generateEmbedding(details.name);

  // Check for duplicates
  if (embedding) {
    const similar = await findSimilarProducts(embedding, 0.95);
    if (similar.length > 0) {
      await logSession(sessionId, 'warn', `Found similar product: ${similar[0].productId}`);
    }
  }

  // Create product
  const { data: newProduct } = await getSupabaseClient()
    .from('products')
    .insert({
      material_profile_id: materialProfileId,
      marketplace_id: marketplace.id,
      external_id: details.externalId,
      name: details.name,
      url: url,
      thumbnail_url: details.imageUrl,
      image_urls: details.imageUrl ? [details.imageUrl] : [],
      status: 'pending_review',
      name_embedding: embedding,
    })
    .select('id')
    .single();

  if (newProduct) {
    await addPrice(newProduct.id, details.price, details.currency);
    await updateSessionStats(sessionId, 1, 1, 0);
    await logSession(sessionId, 'info', `Created product: ${newProduct.id}`);
  }
}

// ============================================
// Helpers
// ============================================

/** Add price record */
async function addPrice(
  productId: string,
  price: number,
  currencyCode: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  // Convert to USD for comparison
  let priceUsd = price;
  if (currencyCode !== 'USD') {
    // TODO: Fetch real exchange rates
    const rates: Record<string, number> = {
      RUB: 0.011,
      EUR: 1.08,
      GBP: 1.27,
      CNY: 0.14,
      JPY: 0.0067,
    };
    priceUsd = price * (rates[currencyCode] || 1);
  }

  await getSupabaseClient()
    .from('prices')
    .insert({
      product_id: productId,
      price,
      currency_code: currencyCode,
      price_usd: priceUsd,
    });
}

/** Convert snake_case to camelCase */
function toCamelCase<T>(obj: Record<string, unknown>): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    result[camelKey] = value;
  }
  return result as T;
}

// ============================================
// Public API
// ============================================

export const materialsAgent = {
  // Session management
  createSession,
  getSession,
  getSessionLogs,
  updateSessionStatus,

  // Task execution
  executeTask,

  // Tools
  getTools,
  getTool,

  // Direct tool access (for admin/testing)
  tools: {
    searchProducts,
    parseProductPage,
    generateEmbedding,
    findSimilarProducts,
  },
};

export default materialsAgent;
