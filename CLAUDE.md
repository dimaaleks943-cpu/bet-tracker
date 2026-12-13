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
- football-data.org — **только через наш бэкенд** (`/football/...`, `src/api/football.api.ts`): он хранит ключ (`FOOTBALL_DATA_API_KEY` в `.env` бэкенда, не коммитить) и кэширует ответы в базе (лиги — сутки, календарь и таблица — 15 минут). Фронт ключа не знает и в football-data напрямую не ходит.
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
| `/football` | `Football` | Карточки лиг → вкладки **«Таблица»** (первая) и **«Календарь»** (матчи по турам, автопрокрутка к текущему туру). Название команды в таблице → страница команды; строка матча в календаре → **сыгранный и собранный в нашу базу** — страница сыгранного матча, иначе — превью | football-data.org через бэкенд (`/football/...`, с кэшем); сопоставление с нашей базой — `GET /matches/` (пара `external_id` команд) |
| `/football/:competition/match/:matchId` | `FootballMatch` | Превью матча (статистика команд перед матчем): хозяева слева, гости справа; сезонные средние обеих команд (В-Н-П, владение, угловые) | матч — football-data (через бэкенд); статистика — `POST /teams/season-stats/batch` |
| `/football/result/:matchId` | `FootballPlayedMatch` | Сыгранный матч из нашей базы (`matchId` — `matches.id`): счёт; «Статистика матча» (матч / таймы, из `extra` SofaScore); «Ход матча» — вертикальный график: время сверху вниз, хозяева слева, гости справа, давление + голы (автор, счёт) + угловые. Открывается из календаря и из колонки «Матч» на странице команды | `GET /matches/{id}` (+ `momentum`, `team_stats[].extra`) |
| `/football/team/:externalId` | `FootballTeam` | Страница клуба: сезонные показатели, графики голов/угловых по отрезкам, таблица матчей (клик по ячейке «Матч» → страница сыгранного матча, по сопернику → его страница; «i» — хронология с Match Momentum) | `/teams/resolve`, `/teams/{id}/season-stats`, `/teams/{id}/season-matches` |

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
