# Team Brief AI Dashboard

Мини-дашборд для команды: быстро задать вопрос AI и получить структурированный ответ.

## Что умеет

- Поле ввода вопроса + кнопка `Спросить AI`
- Красивый вывод ответа
- История последних 5 запросов
- Кнопка `Копировать ответ`
- Быстрые пресеты запросов
- Мини-метрики в UI (кол-во запросов, успешность, среднее время)
- Обработка ошибок на клиенте и сервере

## Технологии

- `FastAPI` + `Jinja2`
- `Vanilla JS` + `CSS`
- OpenAI-compatible API (например, OpenRouter, DeepSeek)

## Быстрый запуск

```bash
cd /home/linux/Documents/Projects/ai-team-dashboard
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Заполните `.env` и запустите:

```bash
uvicorn app.main:app --reload
```

Откройте: [http://127.0.0.1:8000](http://127.0.0.1:8000)

## Настройка `.env`

### Вариант 1: OpenRouter (рекомендованный для демо)

```env
OPENAI_API_KEY=sk-or-...
OPENAI_BASE_URL=https://openrouter.ai/api/v1
OPENAI_MODEL=qwen/qwen3-coder:free
```

### Вариант 2: DeepSeek

```env
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.deepseek.com
OPENAI_MODEL=deepseek-chat
```

## Структура проекта

```text
ai-team-dashboard/
  app/
    main.py         # FastAPI роуты
    llm_client.py   # запросы к LLM + системный промпт
    config.py       # загрузка настроек из .env
  templates/
    index.html      # UI шаблон
  static/
    app.js          # логика фронтенда
    styles.css      # стили
  requirements.txt
  .env.example
```

## Почему это "правильная LLM интеграция"

- Используется **системный промпт** для специализации ассистента (`app/llm_client.py`).
- Есть валидация входных данных.
- Есть обработка ошибок провайдера (включая rate limits/сети), UI не падает.
- Ответы идут через реальный API, а не заглушки.

## Частые проблемы

- `500` на главной: проверь, что зависимости установлены и сервер перезапущен.
- `400`/`429` от LLM: временный лимит или недоступная модель — попробуй другой `OPENAI_MODEL`.
- Не подхватываются новые значения `.env`: перезапусти `uvicorn` полностью (`Ctrl+C` и запуск заново).

## Мини-сценарий для видео (3–5 минут)

1. Показать интерфейс и быстрые пресеты.
2. Отправить реальный запрос и получить ответ.
3. Показать историю из 5 последних запросов.
4. Нажать `Копировать ответ`.
5. Коротко показать `SYSTEM_PROMPT` и объяснить архитектурные решения.
