import { transformFileAsync } from "@babel/core";
import { mkdir, rm, copyFile, cp } from "node:fs/promises";

Bun.plugin({
  name: "solid-ssr",
  setup(build) {
    build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => {
      const compiled = await transformFileAsync(path, {
        presets: [
          ["babel-preset-solid", { generate: "ssr", hydratable: false }],
          "@babel/preset-typescript",
        ],
      });
      return { contents: compiled!.code!, loader: "js" };
    });
  },
});

const { pages } = await import("./page");
const { renderCreatePage } = await import("./create-page");
const { renderStatusPage } = await import("./status-page");
const client = await Bun.file("../client/pack.json").json();
const metadata = await Bun.file("../server.json").json();
const { host, port } = metadata.server;
const address = port === 25565 ? host : `${host}:${port}`;
const pack = { ...client, ...metadata, server: { address } };
const releases = process.env.CUMCRAFT_RELEASES_FILE
  ? await Bun.file(process.env.CUMCRAFT_RELEASES_FILE).json()
  : [];
const configuredMap = process.env.CUMCRAFT_MAP_URL?.trim();
const mapUrl = configuredMap ? new URL(configuredMap) : undefined;
if (
  mapUrl &&
  mapUrl.protocol !== "https:" &&
  !(mapUrl.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(mapUrl.hostname))
) {
  throw new Error("CUMCRAFT_MAP_URL must use HTTPS (HTTP is allowed for localhost previews)");
}
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await Promise.all([
  ...(["en", "ru"] as const).map(async (locale) => {
    const root = locale === "en" ? "dist" : "dist/ru";
    const output = pages(pack, releases, locale, mapUrl?.href);
    for (const [section, html] of Object.entries(output)) {
      const directory = section === "home" ? root : `${root}/${section}`;
      await mkdir(directory, { recursive: true });
      await Bun.write(`${directory}/index.html`, html);
    }
    await mkdir(`${root}/status`, { recursive: true });
    await Bun.write(`${root}/status/index.html`, renderStatusPage(locale));
    await mkdir(`${root}/create`, { recursive: true });
    await Bun.write(`${root}/create/index.html`, renderCreatePage(locale));
  }),
  copyFile("status.css", "dist/status.css"),
  copyFile("style.css", "dist/style.css"),
  cp("fonts", "dist/fonts", { recursive: true }),
  Bun.build({
    entrypoints: ["preferences.ts", "map.ts", "tabs.ts", "drag.ts", "status.ts"],
    outdir: "dist",
    target: "browser",
    format: "iife",
  }),
  copyFile("../server-icon.png", "dist/server-icon.png"),
]);
