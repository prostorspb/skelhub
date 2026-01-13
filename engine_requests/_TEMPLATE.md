# REQ-XXX: [Название]

**Статус:** `pending` | `in-progress` | `resolved` | `blocked`
**Приоритет:** `blocking` | `high` | `medium` | `low`
**Дата создания:** YYYY-MM-DD
**Последнее обновление:** YYYY-MM-DD

---

## 1. Контекст (Зачем это NodePrint)

[Описание use case в NodePrint. Какой пользовательский сценарий требует эту функцию.]

**User story:**
> Как пользователь, я хочу [действие],
> чтобы [цель/результат].

---

## 2. Текущее состояние

**Workaround (если есть):**
```typescript
// Как сейчас обходится отсутствие
```

**Проблемы workaround:**
- ...

**Или:** Workaround невозможен, потому что...

---

## 3. Требуемое поведение

[Детальное описание что должно происходить]

**Input:**
```typescript
interface MyRequest {
  param1: string;   // описание
  param2: number;   // описание, constraints
}
```

**Output:**
```typescript
interface MyResponse {
  result: ...;
}
```

**Поведение:**
- При нормальном выполнении: ...
- При ошибке валидации: ...
- При отсутствии данных: ...

---

## 4. Предлагаемое API

```protobuf
// Proto message definitions
message MyRequest {
  string id = 1;
  // ...
}

message MyResponse {
  // ...
}

// Service method
rpc MyMethod(MyRequest) returns (MyResponse);
```

**REST mapping:**
```
POST /api/v1/my-endpoint
Content-Type: application/json

{ "id": "...", ... }
```

---

## 5. Примеры использования

**Пример 1: Базовый случай**
```typescript
const result = await engine.myMethod({
  id: 'abc123',
});
```

**Пример 2: Edge case**
```typescript
// Когда...
```

---

## 6. Constraints и Edge Cases

- [ ] Constraint 1: ...
- [ ] Constraint 2: ...
- [ ] Что если пустой input: ...
- [ ] Что если конфликт: ...

---

## 7. Зависимости

- **Требует:** REQ-YYY (если есть)
- **Блокирует в NodePrint:**
  - Функция 1
  - Функция 2

---

## 8. Acceptance Criteria

- [ ] API endpoint доступен
- [ ] Возвращает корректный формат
- [ ] Обрабатывает ошибки как описано
- [ ] Документация обновлена
- [ ] Тесты покрывают основные сценарии
