---
name: add-map-points
description: Add or update points, landmarks, or POI markers on the Cumcraft BlueMap.
---

# Add map points

1. Edit `~/develop/other/dotfiles/hosts/cumserver/modules/bluemap-world.conf`, under `marker-sets.landmarks.markers`. Keep existing markers, including `spawn`.
2. Give each point a unique kebab-case ID. Preserve the supplied label and Minecraft Overworld `x y z` coordinates, including negative signs. Ask for any missing coordinates.

```hocon
future-bridge: {
  type: "poi"
  label: "тут будет мост"
  position: { x: 69, y: 109, z: -946 }
}
```

3. Review the dotfiles diff. Markers are server-side: no Cumcraft website edit, GitHub Pages rebuild, or map rerender is needed.
4. If asked to publish, follow the dotfiles deployment instructions for `cumserver`. `minecraft.nix` installs the config as `config/bluemap/maps/world.conf` when Minecraft starts. After deployment, verify the new IDs, labels, and positions under `landmarks.markers` in [live markers.json](https://mine.cum.army/map/maps/world/live/markers.json).
