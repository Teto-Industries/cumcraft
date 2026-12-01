import { renderToString } from "@solidjs/web";
import { For } from "solid-js";
import { copy, type Locale } from "./copy";
import { createCopy, type VideoItem } from "./create-copy";
import { Footer, Header } from "./page";

function VideoCard(props: { video: VideoItem; watchLabel: string }) {
  const watchUrl = () => `https://www.youtube.com/watch?v=${props.video.id}`;
  const embedUrl = () =>
    `https://www.youtube-nocookie.com/embed/${props.video.id}?rel=0`;

  return (
    <figure class="video-card" data-drag="">
      <div class="video-frame">
        <iframe
          src={embedUrl()}
          title={props.video.title}
          loading="lazy"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        />
      </div>
      <figcaption class="video-meta">
        <div class="video-head">
          <h3>{props.video.title}</h3>
          <span class="video-tag">{props.video.tag}</span>
        </div>
        <p>{props.video.caption}</p>
        <a
          class="video-link"
          href={watchUrl()}
          target="_blank"
          rel="noopener noreferrer"
        >
          {props.watchLabel} <span aria-hidden="true">↗</span>
        </a>
      </figcaption>
    </figure>
  );
}

function CreatePageLayout(props: { locale: Locale }) {
  const site = () => copy[props.locale];
  const t = () => createCopy[props.locale];
  const home = "../";
  const root = () => (props.locale === "ru" ? "../../" : "../");
  const alternate = () =>
    `${root()}${props.locale === "en" ? "ru/" : ""}create/`;
  const icon = () => `${root()}server-icon.png`;

  return (
    <html lang={props.locale}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <meta name="description" content={t().description} />
        <title>{t().title}</title>
        <link
          rel="alternate"
          hreflang={props.locale === "en" ? "ru" : "en"}
          href={alternate()}
        />
        <script src={`${root()}preferences.js`}></script>
        <script src={`${root()}drag.js`} defer></script>
        <link rel="icon" type="image/png" href={icon()} />
        <link rel="stylesheet" href={`${root()}style.css`} />
      </head>
      <body>
        <a class="skip" href="#main">
          {site().skip}
        </a>
        <Header locale={props.locale} home={home} icon={icon()} />
        <main id="main" data-drag="landmark">
          <div class="wrap create-page">
            <section class="hero" data-drag="">
              <div class="meta">{t().kicker}</div>
              <h1>{t().heading}</h1>
              <p>{t().lead}</p>
            </section>

            <section aria-labelledby="showcase" data-drag="">
              <h2 id="showcase">{t().showcaseHeading}</h2>
              <div class="video-grid">
                <For each={t().videos}>
                  {(video) => (
                    <VideoCard
                      video={video}
                      watchLabel={t().watchOnYoutube}
                    />
                  )}
                </For>
              </div>
            </section>

            <section aria-labelledby="builds" data-drag="">
              <h2 id="builds">{t().buildsHeading}</h2>
              <p class="section-intro">{t().buildsIntro}</p>
              <div class="selling-grid">
                <For each={t().builds}>
                  {(build) => (
                    <article class="selling-card" data-drag="">
                      <h3>{build.title}</h3>
                      <p>{build.summary}</p>
                    </article>
                  )}
                </For>
              </div>
              <div class="create-links">
                <a href="https://modrinth.com/mod/create-fly" data-drag="">
                  {t().sourceLink} <span aria-hidden="true">↗</span>
                </a>
              </div>
            </section>
          </div>
        </main>
        <Footer locale={props.locale} />
      </body>
    </html>
  );
}

export function renderCreatePage(locale: Locale) {
  return `<!doctype html>${renderToString(() => (
    <CreatePageLayout locale={locale} />
  ))}`;
}
