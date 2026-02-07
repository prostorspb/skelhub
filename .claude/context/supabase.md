# Supabase

## Подключение

```
URL: https://sozjrhdclneprpjzryja.supabase.co
Project Ref: sozjrhdclneprpjzryja
```

**Требования в `.env`:**
```
VITE_SUPABASE_URL=https://sozjrhdclneprpjzryja.supabase.co
VITE_SUPABASE_ANON_KEY=...
SUPABASE_ACCESS_TOKEN=...  # Для миграций (https://supabase.com/dashboard/account/tokens)
```

---

## Таблицы

| Таблица | Назначение |
|---------|------------|
| `projects` | Проекты пользователей и публичные проекты |
| `templates` | Шаблоны из каталога (коллекция) |
| `primitives` | Базовые примитивы (куб, пирамида, etc.) |
| `favorite_profiles` | Избранные профили стержней |
| `user_profiles` | Профили пользователей (роли, блокировки) |
| `audit_logs` | Журнал административных действий |
| `profiles` | Каталог профилей стержней |
| `materials` | Каталог материалов |
| `products` | Товары маркетплейсов |
| `end_types` | Торцевые элементы (caps, plugs, feet) |
| `profile_connector_presets` | Пресеты коннекторов для профилей |

---

## Миграции

Агент может выполнять SQL миграции через Management API:

```bash
# Проверить подключение
node scripts/supabase-migrate.mjs --check

# Список таблиц
node scripts/supabase-migrate.mjs --list-tables

# Выполнить SQL файл
node scripts/supabase-migrate.mjs docs/supabase_schema_v3_templates.sql

# Выполнить SQL запрос
node scripts/supabase-migrate.mjs --sql "SELECT * FROM templates"
```

---

## Файлы миграций

| Файл | Описание |
|------|----------|
| `docs/supabase_schema.sql` | Базовая схема (projects, favorite_profiles) |
| `docs/supabase_schema_v2.sql` | Публичные проекты (is_public, expires_at) |
| `docs/supabase_schema_v3_templates.sql` | Шаблоны и примитивы |
| `docs/supabase_schema_v4_admin.sql` | Админ-панель (user_profiles, audit_logs) |
| `docs/supabase_schema_v5_materials.sql` | Каталог материалов |

---

## Публичные проекты (Share URL)

```bash
# Опубликовать проект
node scripts/publish-project.mjs projects/cube-100.json
```

**Вывод:**
```
Published!
Share URL: http://localhost:5173/p/abc12345
Share ID: abc12345
Expires in 7 days
```

**Логика таблицы `projects`:**
- `user_id = NULL` + `is_public = true` → публичные проекты агента
- `user_id = {uuid}` + `is_public = false` → приватные проекты пользователей
- Публичные проекты истекают через 7 дней

---

## Роли пользователей

| Роль | Может изменять |
|------|----------------|
| `admin` | moderator, partner, user |
| `moderator` | partner, user |
| `partner` | — |
| `user` | — |

**SQL примеры:**
```sql
-- Список пользователей
SELECT email, role, is_blocked FROM user_profiles;

-- Назначить роль
UPDATE user_profiles SET role = 'moderator' WHERE email = 'user@example.com';

-- Заблокировать
UPDATE user_profiles SET is_blocked = true, blocked_reason = 'Спам' WHERE email = 'spam@example.com';

-- Журнал аудита
SELECT actor_email, action, target_user_email, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 20;
```

---

## Файлы сервисов

| Файл | Описание |
|------|----------|
| `src/services/supabaseClient.ts` | Клиент Supabase |
| `src/services/adminService.ts` | API администрирования |
| `src/services/auditService.ts` | Логирование действий |
| `src/services/materialsService.ts` | CRUD каталога |
| `src/services/cloudStorageService.ts` | Облачное хранилище проектов |
| `src/stores/authStore.ts` | Авторизация |
| `src/stores/adminStore.ts` | Админ-панель |
