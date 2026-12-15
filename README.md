# Cumcraft

![Cumcraft server icon](server-icon.png)

This repository defines the Cumcraft Minecraft server.

## Site

Bun renders Solid to static HTML; TypeScript adds interactivity without a client framework.

**Metrics:** A Go job publishes aggregate [status](https://mine.cum.army/status/) data every minute, keeping Prometheus private.

`spark (TPS/MSPT) → FabricExporter → Alloy → Prometheus → Go → /status/data.json`

Report bugs, suggest features, or flag mod compatibility problems in [Issues](https://github.com/Teto-Industries/cumcraft/issues).
