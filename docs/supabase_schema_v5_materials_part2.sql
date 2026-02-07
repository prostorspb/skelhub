-- =====================================================
-- NodePrint Materials Catalog Schema v5 - Part 2
-- Remaining statements after rate limit
-- =====================================================

-- Admin policies (continued)
CREATE POLICY "Admin manage profile_group_members" ON profile_group_members FOR ALL USING (is_admin());
CREATE POLICY "Admin manage material_profiles" ON material_profiles FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_compatibility" ON profile_compatibility FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_connector_presets" ON profile_connector_presets FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_print_settings" ON profile_print_settings FOR ALL USING (is_admin());
CREATE POLICY "Admin manage end_types" ON end_types FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_end_types" ON profile_end_types FOR ALL USING (is_admin());
CREATE POLICY "Admin manage domains" ON domains FOR ALL USING (is_admin());
CREATE POLICY "Admin manage domain_profiles" ON domain_profiles FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_templates" ON profile_templates FOR ALL USING (is_admin());
CREATE POLICY "Admin manage countries" ON countries FOR ALL USING (is_admin());
CREATE POLICY "Admin manage marketplaces" ON marketplaces FOR ALL USING (is_admin());
CREATE POLICY "Admin manage country_marketplaces" ON country_marketplaces FOR ALL USING (is_admin());
CREATE POLICY "Admin manage products" ON products FOR ALL USING (is_admin());
CREATE POLICY "Admin manage prices" ON prices FOR ALL USING (is_admin());
CREATE POLICY "Admin manage product_analogues" ON product_analogues FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_tools" ON agent_tools FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_sessions" ON agent_sessions FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_session_logs" ON agent_session_logs FOR ALL USING (is_admin());

-- Seed data: Materials
INSERT INTO materials (code, name_i18n, category, subcategory, density, is_printable) VALUES
  ('wood_birch', '{"ru": "Берёза", "en": "Birch"}', 'wood', 'hardwood', 0.67, false),
  ('wood_pine', '{"ru": "Сосна", "en": "Pine"}', 'wood', 'softwood', 0.52, false),
  ('wood_bamboo', '{"ru": "Бамбук", "en": "Bamboo"}', 'wood', 'bamboo', 0.35, false),
  ('metal_steel', '{"ru": "Сталь", "en": "Steel"}', 'metal', 'carbon', 7.85, false),
  ('metal_aluminum', '{"ru": "Алюминий", "en": "Aluminum"}', 'metal', 'aluminum', 2.70, false),
  ('metal_brass', '{"ru": "Латунь", "en": "Brass"}', 'metal', 'alloy', 8.50, false),
  ('plastic_pla', '{"ru": "PLA", "en": "PLA"}', 'plastic', 'filament', 1.25, true),
  ('plastic_petg', '{"ru": "PETG", "en": "PETG"}', 'plastic', 'filament', 1.27, true),
  ('plastic_abs', '{"ru": "ABS", "en": "ABS"}', 'plastic', 'filament', 1.04, true),
  ('composite_carbon', '{"ru": "Карбон", "en": "Carbon Fiber"}', 'composite', 'fiber', 1.55, false),
  ('composite_fiberglass', '{"ru": "Стеклопластик", "en": "Fiberglass"}', 'composite', 'fiber', 1.80, false);

-- Seed data: Profiles
INSERT INTO profiles (code, name_i18n, shape, form, outer_diameter, wall_thickness, domain, tags) VALUES
  ('round_solid_3', '{"ru": "Круглый стержень 3мм", "en": "Round Rod 3mm"}', 'round', 'solid', 3, NULL, 'models', '{skewer, craft}'),
  ('round_solid_4', '{"ru": "Круглый стержень 4мм", "en": "Round Rod 4mm"}', 'round', 'solid', 4, NULL, 'models', '{skewer, craft}'),
  ('round_solid_5', '{"ru": "Круглый стержень 5мм", "en": "Round Rod 5mm"}', 'round', 'solid', 5, NULL, 'models', '{dowel}'),
  ('round_solid_6', '{"ru": "Круглый стержень 6мм", "en": "Round Rod 6mm"}', 'round', 'solid', 6, NULL, 'models', '{dowel, carbon}'),
  ('round_solid_8', '{"ru": "Круглый стержень 8мм", "en": "Round Rod 8mm"}', 'round', 'solid', 8, NULL, 'furniture', '{dowel}'),
  ('round_solid_10', '{"ru": "Круглый стержень 10мм", "en": "Round Rod 10mm"}', 'round', 'solid', 10, NULL, 'furniture', '{dowel}'),
  ('round_tube_6x1', '{"ru": "Трубка 6x1мм", "en": "Tube 6x1mm"}', 'round', 'tube', 6, 1, 'models', '{straw, aluminum}'),
  ('round_tube_8x1', '{"ru": "Трубка 8x1мм", "en": "Tube 8x1mm"}', 'round', 'tube', 8, 1, 'models', '{aluminum}'),
  ('round_tube_10x1', '{"ru": "Трубка 10x1мм", "en": "Tube 10x1mm"}', 'round', 'tube', 10, 1, 'furniture', '{aluminum, copper}'),
  ('round_tube_12x1', '{"ru": "Трубка 12x1мм", "en": "Tube 12x1mm"}', 'round', 'tube', 12, 1, 'furniture', '{aluminum, copper}'),
  ('round_tube_16x1', '{"ru": "Трубка 16x1мм", "en": "Tube 16x1mm"}', 'round', 'tube', 16, 1, 'furniture', '{aluminum}'),
  ('round_tube_20x1.5', '{"ru": "Трубка 20x1.5мм", "en": "Tube 20x1.5mm"}', 'round', 'tube', 20, 1.5, 'architecture', '{steel, aluminum}'),
  ('square_solid_5', '{"ru": "Квадрат 5мм", "en": "Square Rod 5mm"}', 'square', 'solid', 5, NULL, 'models', '{}'),
  ('square_solid_8', '{"ru": "Квадрат 8мм", "en": "Square Rod 8mm"}', 'square', 'solid', 8, NULL, 'furniture', '{}'),
  ('square_solid_10', '{"ru": "Квадрат 10мм", "en": "Square Rod 10mm"}', 'square', 'solid', 10, NULL, 'furniture', '{}'),
  ('square_tube_10x1', '{"ru": "Профиль квадратный 10x1мм", "en": "Square Tube 10x1mm"}', 'square', 'tube', 10, 1, 'furniture', '{}'),
  ('square_tube_15x1', '{"ru": "Профиль квадратный 15x1мм", "en": "Square Tube 15x1mm"}', 'square', 'tube', 15, 1, 'furniture', '{}'),
  ('square_tube_20x1.5', '{"ru": "Профиль квадратный 20x1.5мм", "en": "Square Tube 20x1.5mm"}', 'square', 'tube', 20, 1.5, 'architecture', '{}');

-- Seed data: Connector presets
INSERT INTO profile_connector_presets (profile_id, connector_type, insertion_depth, grip_length, neck_length, tolerance, is_default)
SELECT id, 'rigid',
  CASE
    WHEN outer_diameter <= 5 THEN 8
    WHEN outer_diameter <= 10 THEN 10
    ELSE 12
  END,
  CASE
    WHEN outer_diameter <= 5 THEN 6
    WHEN outer_diameter <= 10 THEN 8
    ELSE 10
  END,
  5, 0.2, true
FROM profiles;

-- Seed data: Domains
INSERT INTO domains (code, name_i18n, icon) VALUES
  ('models', '{"ru": "Макеты и модели", "en": "Models & Prototypes"}', 'Cube'),
  ('furniture', '{"ru": "Мебель", "en": "Furniture"}', 'Armchair'),
  ('architecture', '{"ru": "Архитектура", "en": "Architecture"}', 'Building'),
  ('robotics', '{"ru": "Робототехника", "en": "Robotics"}', 'Bot'),
  ('art', '{"ru": "Арт-объекты", "en": "Art Objects"}', 'Palette');

-- Seed data: End types
INSERT INTO end_types (code, name_i18n, category, length, insertion_depth, is_printable) VALUES
  ('cap_flat', '{"ru": "Плоская заглушка", "en": "Flat Cap"}', 'cap', 2, 5, true),
  ('cap_dome', '{"ru": "Купольная заглушка", "en": "Dome Cap"}', 'cap', 5, 5, true),
  ('plug_internal', '{"ru": "Внутренняя заглушка", "en": "Internal Plug"}', 'plug', 0, 8, true),
  ('foot_rubber', '{"ru": "Резиновая ножка", "en": "Rubber Foot"}', 'foot', 5, 5, false),
  ('foot_felt', '{"ru": "Фетровая накладка", "en": "Felt Pad"}', 'foot', 2, 0, false),
  ('wheel_caster', '{"ru": "Колёсико", "en": "Caster Wheel"}', 'wheel', 30, 8, false),
  ('hook_wall', '{"ru": "Настенный крюк", "en": "Wall Hook"}', 'hook', 20, 10, true),
  ('bracket_l', '{"ru": "L-кронштейн", "en": "L-Bracket"}', 'bracket', 15, 8, true);

-- Seed data: Countries
INSERT INTO countries (code, name_i18n, currency_code, default_language) VALUES
  ('RU', '{"ru": "Россия", "en": "Russia"}', 'RUB', 'ru'),
  ('US', '{"ru": "США", "en": "United States"}', 'USD', 'en'),
  ('GB', '{"ru": "Великобритания", "en": "United Kingdom"}', 'GBP', 'en'),
  ('DE', '{"ru": "Германия", "en": "Germany"}', 'EUR', 'de'),
  ('CN', '{"ru": "Китай", "en": "China"}', 'CNY', 'zh'),
  ('JP', '{"ru": "Япония", "en": "Japan"}', 'JPY', 'ja');

-- Seed data: Marketplaces
INSERT INTO marketplaces (code, name, country_code, region, api_type, priority) VALUES
  ('ozon', 'Ozon', 'RU', 'russia', 'affiliate', 10),
  ('wildberries', 'Wildberries', 'RU', 'russia', 'affiliate', 9),
  ('yandex_market', 'Яндекс Маркет', 'RU', 'russia', 'affiliate', 8),
  ('amazon_us', 'Amazon US', 'US', 'usa', 'amazon_pa', 10),
  ('amazon_de', 'Amazon DE', 'DE', 'europe', 'amazon_pa', 10),
  ('amazon_uk', 'Amazon UK', 'GB', 'europe', 'amazon_pa', 10),
  ('aliexpress', 'AliExpress', NULL, 'global', 'affiliate', 5);

-- Seed data: Country-marketplace mappings (Russia)
INSERT INTO country_marketplaces (country_code, marketplace_id, priority)
SELECT 'RU', id,
  CASE code
    WHEN 'ozon' THEN 10
    WHEN 'wildberries' THEN 9
    WHEN 'yandex_market' THEN 8
    WHEN 'aliexpress' THEN 3
    ELSE 1
  END
FROM marketplaces WHERE code IN ('ozon', 'wildberries', 'yandex_market', 'aliexpress');

-- Seed data: Country-marketplace mappings (US)
INSERT INTO country_marketplaces (country_code, marketplace_id, priority)
SELECT 'US', id,
  CASE code
    WHEN 'amazon_us' THEN 10
    WHEN 'aliexpress' THEN 3
    ELSE 1
  END
FROM marketplaces WHERE code IN ('amazon_us', 'aliexpress');

-- Seed data: Agent tools
INSERT INTO agent_tools (code, name, description, handler_type, config, status) VALUES
  ('search_ozon', 'Ozon Search', 'Search products on Ozon marketplace', 'api', '{"base_url": "https://api.ozon.ru"}', 'active'),
  ('search_wildberries', 'Wildberries Search', 'Search products on Wildberries', 'scraper', '{"base_url": "https://www.wildberries.ru"}', 'active'),
  ('search_aliexpress', 'AliExpress Search', 'Search products on AliExpress', 'affiliate', '{"base_url": "https://api.aliexpress.com"}', 'active'),
  ('parse_product_page', 'Product Page Parser', 'Extract product details from page URL', 'scraper', '{}', 'active'),
  ('generate_embedding', 'Embedding Generator', 'Generate text embedding for deduplication', 'llm', '{"model": "text-embedding-3-small"}', 'active'),
  ('find_analogues', 'Analogue Finder', 'Find similar products across marketplaces', 'llm', '{}', 'active');

COMMENT ON SCHEMA public IS 'NodePrint Materials Catalog v5 - Full materials system with AI agent support';
