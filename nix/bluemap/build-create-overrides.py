#!/usr/bin/env python3
import json
import struct
import sys
import zipfile
from collections import defaultdict
from pathlib import Path, PurePosixPath


FACES = ("north", "south", "east", "west", "up", "down")


def box(start, end, texture):
    return {
        "from": start,
        "to": end,
        "faces": {face: {"texture": f"#{texture}", "uv": [0, 0, 16, 16]} for face in FACES},
    }


def model(textures, elements):
    return {"textures": {**textures, "particle": next(iter(textures.values()))}, "elements": elements}


def water_wheel():
    # BlueMap accepts coordinates outside vanilla's model-element limits.
    radius = 16
    paddle = 4
    elements = [box([6, 0, 6], [10, 16, 10], "shaft")]
    for angle in range(0, 360, 45):
        spoke = box([6, 6, 10], [10, 10, 8 + radius - paddle], "log")
        blade = box([8 - paddle, 2, 8 + radius - paddle], [8 + paddle, 14, 8 + radius], "planks")
        for element in (spoke, blade):
            element["rotation"] = {"origin": [8, 8, 8], "axis": "y", "angle": angle}
        elements.extend((spoke, blade))
    elements.append(box([5, 5, 5], [11, 11, 11], "metal"))
    textures = {
        "shaft": "create:block/axis",
        "log": "minecraft:block/oak_log",
        "planks": "minecraft:block/oak_planks",
        "metal": "create:block/waterwheel_metal",
    }
    return model(textures, elements)


def resource(value):
    return value.split(":", 1) if ":" in value else ("minecraft", value)


def asset(value, folder=""):
    namespace, name = resource(value)
    return f"assets/{namespace}/{folder}{name}"


class Converter:
    def __init__(self, jar):
        self.jar = jar
        self.names = set(jar.namelist())
        self.meshes = {}
        self.failed = {}

    def read_model(self, model_id):
        textures = {}
        loader = None
        seen = set()
        current = model_id
        while current:
            if current in seen:
                raise ValueError(f"model inheritance cycle: {current}")
            seen.add(current)
            path = asset(current, "models/") + ".json"
            if path not in self.names:
                if current.startswith("create:"):
                    raise ValueError(f"missing model {current}")
                break
            data = json.loads(self.jar.read(path))
            for key, value in data.get("textures", {}).items():
                textures.setdefault(key, value)
            if loader is None and "loader" in data:
                loader = data
            current = data.get("parent")
        if loader is None or loader["loader"] != "neoforge:obj":
            return None
        return self.read_obj(loader, textures)

    def texture(self, value, textures):
        # Teto backtank materials reference texture slots as bare numbers (map_Kd 0).
        if value.isdecimal():
            value = f"#{value}"
        seen = set()
        while value.startswith("#"):
            key = value[1:]
            if key in seen or key not in textures:
                raise ValueError(f"unresolved texture {value}")
            seen.add(key)
            value = textures[key]
        namespace, name = resource(value)
        if namespace not in ("minecraft", "create") or not name.startswith("block/"):
            raise ValueError(f"unsupported texture {value}")
        if namespace == "create" and asset(f"{namespace}:{name}", "textures/") + ".png" not in self.names:
            raise ValueError(f"missing texture {namespace}:{name}")
        return f"{namespace}:{name}"

    def read_materials(self, path):
        materials = {}
        current = None
        for line in self.jar.read(path).decode("utf-8").splitlines():
            parts = line.split(None, 1)
            if not parts:
                continue
            if parts[0] == "newmtl":
                current = parts[1].strip()
            elif parts[0] == "map_Kd":
                materials[current] = parts[1].strip()
        return materials

    @staticmethod
    def triangulate(face, positions, uvs):
        if len(face) not in (3, 4):
            raise ValueError(f"unsupported {len(face)}-vertex face")
        vertices = []
        for vertex in face:
            indices = vertex.split("/")
            if len(indices) < 2 or not indices[1]:
                raise ValueError("missing face UV")
            vi, ti = int(indices[0]), int(indices[1])
            if not vi or not ti:
                raise ValueError("invalid face index")
            vertices.append(positions[vi - 1 if vi > 0 else vi] + uvs[ti - 1 if ti > 0 else ti])
        for i in range(1, len(vertices) - 1):
            yield from (vertices[0], vertices[i], vertices[i + 1])

    def read_obj(self, loader, textures):
        path = asset(loader["model"])
        if path not in self.names:
            raise ValueError(f"missing OBJ {path}")
        positions, uvs, materials = [], [], {}
        groups = defaultdict(list)
        material = None
        for line in self.jar.read(path).decode("utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            command, args = parts[0], parts[1:]
            if command == "mtllib":
                for name in args:
                    mtl = str(PurePosixPath(path).parent / name)
                    materials.update(self.read_materials(mtl))
            elif command == "v":
                positions.append(tuple(map(float, args[:3])))
            elif command == "vt":
                u, v = map(float, args[:2])
                # Create's flip_v is for Minecraft image coordinates; BlueMap's V starts at the bottom.
                uvs.append((u, v if loader.get("flip_v", False) else 1 - v))
            elif command == "usemtl":
                material = " ".join(args)
            elif command == "f":
                if material not in materials:
                    raise ValueError(f"missing diffuse map for material {material} in {path}")
                texture = self.texture(materials[material], textures)
                groups[texture].extend(self.triangulate(args, positions, uvs))
        if not groups:
            raise ValueError(f"no faces in {path}")
        return groups

    def convert(self, model_id):
        if model_id in self.meshes:
            return True
        if model_id in self.failed:
            return False
        try:
            mesh = self.read_model(model_id)
        except (ValueError, KeyError, IndexError) as error:
            self.failed[model_id] = str(error)
            return False
        if mesh is None:
            return False
        self.meshes[model_id] = mesh
        return True

    def mark_variants(self, node):
        changed = False
        if isinstance(node, dict):
            if "model" in node and self.convert(node["model"]):
                node["renderer"] = "cumcraft:create_mesh"
                changed = True
            for value in node.values():
                if isinstance(value, (dict, list)):
                    changed = self.mark_variants(value) or changed
        elif isinstance(node, list):
            for value in node:
                changed = self.mark_variants(value) or changed
        return changed

    def binary(self):
        # CMS1: DataInputStream layout, with three XYZUV vertices per triangle.
        output = bytearray(struct.pack(">Ii", 0x434D5331, len(self.meshes)))

        def utf(value):
            data = value.encode("ascii")
            output.extend(struct.pack(">H", len(data)))
            output.extend(data)

        for model_id, groups in sorted(self.meshes.items()):
            utf(model_id)
            output.extend(struct.pack(">i", len(groups)))
            for texture, vertices in sorted(groups.items()):
                utf(texture)
                output.extend(struct.pack(">i", len(vertices) // 3))
                for vertex in vertices:
                    output.extend(struct.pack(">5f", *vertex))
        return output


def write_json(output, path, value):
    path = output / path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def main(client_jar, output):
    write_json(output, "pack.mcmeta", {"pack": {
        "description": "BlueMap Create model overrides",
        "min_format": [97, 1], "max_format": [97, 1],
    }})
    write_json(output, "assets/create/models/block/water_wheel/block.json", water_wheel())
    with zipfile.ZipFile(client_jar) as jar:
        converter = Converter(jar)
        changed = 0
        for path in sorted(converter.names):
            if path.startswith("assets/create/blockstates/") and path.endswith(".json"):
                state = json.loads(jar.read(path))
                if converter.mark_variants(state):
                    write_json(output, path, state)
                    changed += 1
        binary = output / "assets/cumcraft/create-meshes.bin"
        binary.parent.mkdir(parents=True, exist_ok=True)
        binary.write_bytes(converter.binary())
        for model_id, reason in sorted(converter.failed.items()):
            print(f"unsupported {model_id}: {reason}", file=sys.stderr)
        print(f"{changed} blockstates, {len(converter.meshes)} meshes, "
              f"{sum(len(v) for groups in converter.meshes.values() for v in groups.values()) // 3} triangles")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(f"usage: {sys.argv[0]} CLIENT_JAR OUTPUT_DIR")
    main(Path(sys.argv[1]), Path(sys.argv[2]))
