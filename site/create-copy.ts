import type { Locale } from "./copy";

export type VideoItem = {
  id: string;
  title: string;
  tag: string;
  caption: string;
};

type CreateCopy = {
  title: string;
  description: string;
  kicker: string;
  heading: string;
  lead: string;
  showcaseHeading: string;
  watchOnYoutube: string;
  videos: readonly VideoItem[];
  buildsHeading: string;
  buildsIntro: string;
  builds: readonly { title: string; summary: string }[];
  sourceLink: string;
};

const en: CreateCopy = {
  title: "Create on Cumcraft",
  description: "Trains, factories and moving machinery in Cumcraft’s Create update for Minecraft 26.3.",
  kicker: "The Create update · Minecraft 26.3",
  heading: "Create on Cumcraft",
  lead: "We’re adding Create Fly to our existing world, along with REI for looking up items and recipes in-game.",
  showcaseHeading: "See Create in action",
  watchOnYoutube: "Watch on YouTube",
  videos: [
    {
      id: "rR8W-f9YhYA",
      title: "This is Create.",
      tag: "Main trailer · 5 min",
      caption: "Windmills, harvesters, bakery belts and moving doors.",
    },
    {
      id: "tz5maMNgWqE",
      title: "This is Create. (2025)",
      tag: "Create showcase · Trains",
      caption: "A tour of Create’s machinery, including trains and railways.",
    },
    {
      id: "FGVkC8ZVHHw",
      title: "Create 6.0: Post-Production",
      tag: "Ziplines & delivery",
      caption: "Chain ziplines, package delivery, and shared storage.",
    },
  ],
  buildsHeading: "What will you build?",
  buildsIntro: "Bring moving machinery to your builds, farms and routes across the world.",
  builds: [
    { title: "Trains and stations", summary: "Build your own passenger and cargo trains to connect bases and farms." },
    { title: "Working factories", summary: "Use belts, gears and machines to move materials and turn them into useful things." },
    { title: "Harvesting machines", summary: "Build contraptions that harvest crops and bring them back from the fields." },
    { title: "Moving builds", summary: "Make doors that move, windmills that turn and contraptions of your own design." },
  ],
  sourceLink: "Explore Create Fly on Modrinth",
};

const ru: CreateCopy = {
  title: "Create на Cumcraft",
  description: "Поезда, заводы и подвижные механизмы в обновлении Cumcraft для Minecraft 26.3.",
  kicker: "Обновление Create · Minecraft 26.3",
  heading: "Create на Cumcraft",
  lead: "Добавляем Create Fly в наш мир, а вместе с ним — REI для поиска предметов и рецептов прямо в игре.",
  showcaseHeading: "Create в действии",
  watchOnYoutube: "Открыть на YouTube",
  videos: [
    {
      id: "rR8W-f9YhYA",
      title: "This is Create.",
      tag: "Главный трейлер · 5 мин",
      caption: "Ветряки, комбайны, пекарни на лентах и подвижные ворота.",
    },
    {
      id: "tz5maMNgWqE",
      title: "This is Create. (2025)",
      tag: "Обзор Create · Поезда",
      caption: "Обзор механизмов Create, включая поезда и железные дороги.",
    },
    {
      id: "FGVkC8ZVHHw",
      title: "Create 6.0: Post-Production",
      tag: "Зиплайны и доставка",
      caption: "Цепные зиплайны, доставка посылок и общие склады.",
    },
  ],
  buildsHeading: "Что ты построишь?",
  buildsIntro: "Добавь движущиеся механизмы в свои постройки, фермы и дороги между ними.",
  builds: [
    { title: "Поезда и станции", summary: "Собери свои пассажирские и грузовые поезда, чтобы связать базы и фермы." },
    { title: "Работающие заводы", summary: "Используй ленты, шестерни и механизмы для перевозки и переработки ресурсов." },
    { title: "Уборка урожая", summary: "Построй механизмы, которые собирают урожай и привозят его с полей." },
    { title: "Подвижные постройки", summary: "Сделай движущиеся ворота, вращающиеся ветряки и механизмы собственной конструкции." },
  ],
  sourceLink: "Посмотреть Create Fly на Modrinth",
};

export const createCopy = { en, ru } satisfies Record<Locale, CreateCopy>;
