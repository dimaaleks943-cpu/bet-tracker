# Bet Tracker

Личный трекер спортивных ставок и банкролла + футбольная статистика для анализа матчей перед ставкой.

## Репозитории

| Путь | Что | Подробности |
|---|---|---|
| `~/Desktop/betTracker/bet-tracker` (этот) | Фронтенд: React 18 + TypeScript + Vite 4 + MUI 7 + react-router 7 + recharts + axios | этот файл, `STRUCTURE.md`, `PROJECT_RULES.md` |
| `~/Desktop/betTracker/bet-tracker-api` | Бэкенд: FastAPI + SQLAlchemy + SQLite | `../bet-tracker-api/CLAUDE.md` — таблицы, эндпоинты, логика импорта |

## Запуск

```bash
npm run dev                          # фронт, http://localhost:5173
cd ../bet-tracker-api && .venv/bin/python -m uvicorn app.main:app --reload --port 8000   # бэк
```

- Адрес бэка — `VITE_API_BASE_URL` (по умолчанию `http://127.0.0.1:8000`), `src/constants/api.consts.ts`.
- football-data.org — через vite-proxy `/football-api` (`vite.config.ts`), ключ `VITE_FOOTBALL_DATA_API_KEY` в `.env` (файл не коммитить).
- Проверка: `npx tsc --noEmit -p .` и `npm run lint`. В `BetForm.tsx` и `useThemeMode.tsx` есть 2 старых предупреждения `react-refresh` — `lint` с `--max-warnings 0` из-за них падает; свои файлы проверяй точечно.

## Документация — что где

- `STRUCTURE.md` — структура `src/`, именование файлов. **Следовать при добавлении файлов.**
- `PROJECT_RULES.md` — цвета только из `constants/color/`, без магических строк, enum + интерфейсы сущности в одном файле, константы одного файла — внутри файла. **Следовать всегда.**
- `docs/DATA_COLLECTION.md` — откуда берутся данные о матчах и как собирать туры с SofaScore.
- `.claude/agents/round-collector.md` — агент сбора туров («собери тур N»).
- `../bet-tracker-api/CLAUDE.md` — схема базы и API.

## Страницы

| Маршрут | Страница | Идея | Данные |
|---|---|---|---|
| `/` | `Bets` | Список ставок: поиск, фильтры, добавление/редактирование (`BetModal`, `BetForm`) | наш API `/bets/`, `/teams/` |
| `/statistics` | `Statistics` | Прибыль, оборот, средний коэффициент, график баланса (recharts) | `/bets/`, `/budget/` |
| `/budget` | `Budget` | Банкролл: стартовый баланс, пополнения, снятия, прибыль со ставок | `/budget/transactions/`, `/budget/summary/` |
| `/football` | `Football` | Карточки лиг → вкладки **«Таблица»** (первая) и **«Календарь»** (матчи по турам, автопрокрутка к текущему туру). Название команды в таблице → страница команды; строка матча в календаре → страница матча | football-data.org напрямую |
| `/football/:competition/match/:matchId` | `FootballMatch` | Превью матча: хозяева слева, гости справа; сезонные средние обеих команд (В-Н-П, владение, угловые) | матч — football-data; статистика — `POST /teams/season-stats/batch` |
| `/football/team/:externalId` | `FootballTeam` | Заготовка страницы клуба: сезонные показатели + матчи с угловыми (минута и счёт) | `/teams/resolve`, `/teams/{id}/season-stats`, `/teams/{id}/season-matches` |

### Футбол: важное
- На фронте у команд **id football-data.org** (Torino = 586), в нашей базе свой `teams.id` (Torino = 30). Связь — `teams.external_id`; фронт всегда идёт через `/teams/resolve` или batch-эндпоинт, передавая id football-data **и название** (по названию привязываются команды без `external_id`).
- Сезонная статистика — только по матчам, собранным в нашу базу (`docs/DATA_COLLECTION.md`). Поэтому на страницах показывается «Матчей в выборке».
- Текущий сезон — `getCurrentSeason()` в `interfaces/football.interface.ts` (сезон начинается в июле, формат «2026/27»).
- Текущий тур в календаре — первый тур, где есть несыгранный матч.
- Шапка фиксированная, 110px (`App.tsx`) — учитывать при прокрутке к элементам (`scrollMarginTop`).

## Работа с git

- Основная ветка фронта и бэка — **`dev`**. Не пушить без явной просьбы.
- Бэкенд: изменения коммитим сразу в `dev` репозитория `bet-tracker-api`.

## Проверка в браузере

Пользователь держит свой `npm run dev` на `localhost:5173` (`[::1]`). Чтобы проверить свою ветку, не трогая его сервер, поднимай vite на `127.0.0.1:5173` — этот origin разрешён в CORS бэка:

```bash
(set -a; . <путь к основному чекауту>/.env; set +a; npx vite --host 127.0.0.1 --port 5173 --strictPort)
```

После проверки останови только свой процесс.
