import { renderToString } from "@solidjs/web";
import { copy, type Locale } from "./copy";
import { Footer, Header } from "./page";
import { metrics, periods, statusCopy, worlds } from "./status-copy";

function StatusPage(props: { locale: Locale }) {
  const t = statusCopy[props.locale];
  const root = props.locale === "ru" ? "../../" : "../";
  const alternate = props.locale === "ru" ? "en" : "ru";
  const icon = `${root}server-icon.png`;

  return (
    <html lang={props.locale}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{t.title} — Cumcraft</title>
        <link rel="alternate" hreflang={alternate} href={`${root}${alternate === "ru" ? "ru/" : ""}status/`} />
        <script src={`${root}preferences.js`}></script>
        <script src={`${root}drag.js`} defer></script>
        <script src={`${root}status.js`} defer></script>
        <link rel="icon" type="image/png" href={icon} />
        <link rel="stylesheet" href={`${root}style.css`} />
        <link rel="stylesheet" href={`${root}status.css`} />
      </head>
      <body>
        <a class="skip" href="#main">{copy[props.locale].skip}</a>
        <Header locale={props.locale} section="status" home="../" icon={icon} />
        <main data-drag="landmark" class="wrap status" id="main" data-source={`${root}status/data.json`}>
          <div class="row heading" data-drag="">
            <h1>{t.title}</h1>
            <div role="status"><strong id="health">{t.loading}</strong> <span id="checked" /></div>
          </div>
          <div id="snapshot" hidden>
            <section data-drag="" id="history" aria-label={t.metric}>
              <div class="metrics" role="group" aria-label={t.metric}>
                {metrics.map((key) => (
                  <button type="button" data-drag="" value={key} aria-pressed={key === "players" ? "true" : "false"}>
                    {t[key]}<strong id={key}>—</strong>
                  </button>
                ))}
              </div>
              <div class="row controls">
                <span id="summary" />
                <div data-drag="" class="periods" role="group" aria-label={t.period}>
                  {periods.map((key, index) => (
                    <button type="button" value={key} aria-pressed={key === "24h" ? "true" : "false"}>{t.periods[index]}</button>
                  ))}
                </div>
              </div>
              <div class="plot">
                <div id="scale" />
                <div id="graph" tabindex="0" role="slider" aria-label={t.metric}>
                  <svg viewBox="0 0 720 180" preserveAspectRatio="none" aria-hidden="true" />
                  <div class="cursor" hidden />
                  <span class="tip" hidden />
                </div>
                <div id="axis" />
              </div>
              <div class="row" id="groups" hidden />
              <div class="row" id="legend" hidden>
                {worlds.map((world) => <span class={world}>{t[world]}</span>)}
              </div>
            </section>
            <div class="pair">
              <section data-drag="">
                <h2>{t.dimensions}</h2>
                {worlds.map((world) => (
                  <div class={`row dimension ${world}`}>
                    <span>{t[world]}</span><strong id={world}>—</strong>
                  </div>
                ))}
              </section>
              <section data-drag="">
                <h2>{t.budget}</h2>
                <div class="row"><span id="cost" /><strong id="percent" /></div>
                <div class="meter"><div id="used" /></div>
                <p>{t.budgetHint}</p>
              </section>
            </div>
            <section data-drag="">
              <div class="row activity-head">
                <h2>{t.activity}</h2>
                <span id="window">{t.year}</span>
                <div class="activity-switch" role="group" aria-label={t.activity} data-drag="">
                  <button type="button" aria-pressed="false" aria-controls="heat">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1h8v2h2v2h1v6h-1v2h-2v2H4v-2H2v-2H1V5h1V3h2ZM8 4v5h3" /></svg>
                    {t.byHour}
                  </button>
                  <button type="button" aria-pressed="true" aria-controls="heat">
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3h14v12H1ZM1 7h14M5 1v4m6-4v4M4 10h2m1 0h2m1 0h2m-8 2h2m1 0h2" /></svg>
                    {t.byDay}
                  </button>
                </div>
              </div>
              <div class="week" id="activity-grid">
                <div id="months" hidden />
                <div class="days">{t.weekdays.map((day) => <span>{day}</span>)}</div>
                <div id="heat" tabindex="0" role="slider" aria-label={t.meanPlayers} />
                <div class="times">{["00", "03", "06", "09", "12", "15", "18", "21"].map((h) => <span>{h}</span>)}</div>
              </div>
              <div class="row">
                <span id="busy" />
                <span class="key">{t.less}{[0, 1, 2, 3, 4].map((level) => <i data-level={level} />)}{t.more}</span>
              </div>
            </section>
            <section data-drag="">
              <div class="row"><h2>{t.census}</h2><span>{t.loaded}</span></div>
              <div id="mobs" />
            </section>
            <section data-drag="">
              <div class="row"><h2>{t.availability}</h2><span id="success" /></div>
              <div id="uptime" tabindex="0" role="slider" aria-label={t.availability} />
              <div class="row"><span>{t.ago}</span><span id="day" /><span>{t.now}</span></div>
            </section>
          </div>
        </main>
        <Footer locale={props.locale} />
      </body>
    </html>
  );
}

export function renderStatusPage(locale: Locale) {
  return `<!doctype html>${renderToString(() => <StatusPage locale={locale} />)}`;
}
