export const metrics = ["players", "tps", "mspt", "chunks", "entities"] as const;
export const worlds = ["overworld", "the_nether", "the_end"] as const;
export const periods = ["1h", "24h", "7d", "30d"] as const;

const en = {
  title: "Server status", loading: "Checking the server…", failed: "No data yet. Retrying in a minute.",
  online: "Online", offline: "Offline", degraded: "Running slowly", unknown: "Status unknown",
  updated: "Last check", stale: "Showing past readings", missing: "No readings",
  players: "Players", tps: "TPS", mspt: "MSPT", chunks: "Chunks", entities: "Entities",
  metric: "Graph", period: "Time range", periods: ["1h", "24h", "7d", "30d"],
  peak: "Peak", average: "Average", hours: "player-hours", ms: "ms",
  targets: { tps: "Target: 20 ticks per second", mspt: "Budget: 50 ms per tick" },
  dimensions: "Players by dimension", overworld: "Overworld", the_nether: "Nether", the_end: "The End",
  budget: "Tick budget", budgetHint: "Above 50 ms per tick, the world slows down.",
  byHour: "Hours", byDay: "Days", year: "Last year · UTC",
  activity: "When people play", month: "Last 30 days", local: "Local time", busiest: "Busiest",
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  meanPlayers: "Average players", less: "Less", more: "More",
  census: "Creature census", loaded: "Most common loaded mobs",
  groups: { creature: "Animals", monster: "Monsters", aquatic: "Aquatic", other: "Other" },
  availability: "Availability", checks: "of recorded hourly checks passed", ago: "30 days ago", now: "Now",
  gaps: "Hatched areas have missing checks.",
  mobs: {
    cow: "Cow", sheep: "Sheep", pig: "Pig", chicken: "Chicken", villager: "Villager",
    zombie: "Zombie", skeleton: "Skeleton", spider: "Spider", creeper: "Creeper", bat: "Bat",
    bee: "Bee", enderman: "Enderman", squid: "Squid", cod: "Cod", horse: "Horse", wolf: "Wolf",
  },
};

const ru: typeof en = {
  title: "Состояние сервера", loading: "Проверяем сервер…", failed: "Данных пока нет. Проверим через минуту.",
  online: "В сети", offline: "Не в сети", degraded: "Тормозит", unknown: "Статус неизвестен",
  updated: "Проверка", stale: "Показаны прошлые замеры", missing: "Нет данных",
  players: "Игроки", tps: "TPS", mspt: "MSPT", chunks: "Чанки", entities: "Сущности",
  metric: "График", period: "Период", periods: ["1 ч", "24 ч", "7 д", "30 д"],
  peak: "Пик", average: "В среднем", hours: "игроко-часов", ms: "мс",
  targets: { tps: "Цель: 20 тиков в секунду", mspt: "Бюджет: 50 мс на тик" },
  dimensions: "Игроки по измерениям", overworld: "Верхний мир", the_nether: "Незер", the_end: "Энд",
  budget: "Бюджет тика", budgetHint: "Если тик длится больше 50 мс, мир замедляется.",
  byHour: "Часы", byDay: "Дни", year: "За год · UTC",
  activity: "Когда играют", month: "За 30 дней", local: "Местное время", busiest: "Пик",
  weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  meanPlayers: "В среднем в игре", less: "Реже", more: "Чаще",
  census: "Перепись мобов", loaded: "Кого больше в загруженных чанках",
  groups: { creature: "Животные", monster: "Монстры", aquatic: "Водные", other: "Прочие" },
  availability: "Доступность", checks: "успешных почасовых проверок", ago: "30 дней назад", now: "Сейчас",
  gaps: "Штриховка — пропуски в данных.",
  mobs: {
    cow: "Корова", sheep: "Овца", pig: "Свинья", chicken: "Курица", villager: "Житель",
    zombie: "Зомби", skeleton: "Скелет", spider: "Паук", creeper: "Крипер", bat: "Летучая мышь",
    bee: "Пчела", enderman: "Эндермен", squid: "Спрут", cod: "Треска", horse: "Лошадь", wolf: "Волк",
  },
};

export const statusCopy = { en, ru };
