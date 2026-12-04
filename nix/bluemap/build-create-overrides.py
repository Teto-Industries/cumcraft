#!/usr/bin/env python3
import json
import sys
from pathlib import Path


FACES = ("north", "south", "east", "west", "up", "down")


def box(start, end, texture):
    return {
        "from": start,
        "to": end,
        "faces": {face: {"texture": f"#{texture}", "uv": [0, 0, 16, 16]} for face in FACES},
    }


def model(textures, elements):
    return {"textures": {**textures, "particle": next(iter(textures.values()))}, "elements": elements}


def cog(large):
    # The original OBJ bounds are -1..17 and -7..23 respectively.
    radius, shoulder, tooth = (12, 8, 15) if large else (7, 5, 9)
    wood = "create:block/large_cogwheel" if large else "create:block/cogwheel_1"
    elements = [
        box([8 - radius, 6, 8 - shoulder], [8 + radius, 10, 8 + shoulder], "wood"),
        box([8 - shoulder, 6, 8 - radius], [8 + shoulder, 10, 8 - shoulder], "wood"),
        box([8 - shoulder, 6, 8 + shoulder], [8 + shoulder, 10, 8 + radius], "wood"),
        box([6, 0, 6], [10, 16, 10], "shaft"),
    ]
    for offset in (-(shoulder // 2), shoulder // 2):
        for side in (-1, 1):
            lo, hi = sorted((8 + side * radius, 8 + side * tooth))
            elements.append(box([lo, 6, 8 + offset - 1], [hi, 10, 8 + offset + 1], "wood"))
            elements.append(box([8 + offset - 1, 6, lo], [8 + offset + 1, 10, hi], "wood"))
    return model({"wood": wood, "shaft": "create:block/cogwheel_axis"}, elements)


def water_wheel(large, extension=False):
    # BlueMap accepts coordinates outside vanilla's model-element limits.
    radius = 39 if large else 16
    paddle = 7 if large else 4
    elements = [box([6, 0, 6], [10, 16, 10], "shaft")]
    for angle in range(0, 360, 45):
        spoke = box([6, 6, 10], [10, 10, 8 + radius - paddle], "log")
        blade = box([8 - paddle, 2, 8 + radius - paddle], [8 + paddle, 14, 8 + radius], "planks")
        for element in (spoke, blade):
            element["rotation"] = {"origin": [8, 8, 8], "axis": "y", "angle": angle}
        elements.extend((spoke, blade))
    if not extension:
        elements.append(box([5, 5, 5], [11, 11, 11], "metal"))
    textures = {
        "shaft": "create:block/axis",
        "log": "minecraft:block/oak_log",
        "planks": "minecraft:block/oak_planks",
        "metal": "create:block/waterwheel_metal",
    }
    return model(textures, elements)


def blaze_burner():
    elements = [
        box([2, 0, 2], [14, 3, 14], "metal"),
        box([2, 13, 2], [14, 15, 14], "metal"),
    ]
    for x in (2, 12):
        for z in (2, 12):
            elements.append(box([x, 3, z], [x + 2, 13, z + 2], "metal"))
    return model({"metal": "create:block/blaze_heater_brazier"}, elements)


def main(output):
    models = {
        "cogwheel/block": cog(False),
        "large_cogwheel/block": cog(True),
        "water_wheel/block": water_wheel(False),
        "large_water_wheel/block": water_wheel(True),
        "large_water_wheel/block_extension": water_wheel(True, extension=True),
        "blaze_burner/block": blaze_burner(),
    }
    files = {
        "pack.mcmeta": {
            "pack": {
                "description": "BlueMap Create model overrides",
                "min_format": [97, 1],
                "max_format": [97, 1],
            }
        }
    }
    files.update({f"assets/create/models/block/{name}.json": value for name, value in models.items()})
    for name, value in files.items():
        path = output / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(f"usage: {sys.argv[0]} output_dir")
    main(Path(sys.argv[1]))
