package army.cumcraft.bluemap;

import de.bluecolored.bluemap.core.map.TextureGallery;
import de.bluecolored.bluemap.core.map.hires.RenderSettings;
import de.bluecolored.bluemap.core.map.hires.TileModel;
import de.bluecolored.bluemap.core.map.hires.TileModelView;
import de.bluecolored.bluemap.core.map.hires.block.BlockRenderer;
import de.bluecolored.bluemap.core.map.hires.block.BlockRendererType;
import de.bluecolored.bluemap.core.resources.pack.resourcepack.ResourcePack;
import de.bluecolored.bluemap.core.resources.pack.resourcepack.ResourcePackExtension;
import de.bluecolored.bluemap.core.resources.pack.resourcepack.blockstate.Variant;
import de.bluecolored.bluemap.core.resources.pack.resourcepack.texture.Texture;
import de.bluecolored.bluemap.core.util.Key;
import de.bluecolored.bluemap.core.util.math.Color;
import de.bluecolored.bluemap.core.util.math.VectorM3f;
import de.bluecolored.bluemap.core.world.LightData;
import de.bluecolored.bluemap.core.world.block.BlockNeighborhood;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public final class CreateMeshRenderer implements BlockRenderer {
    private static final Key ID = new Key("cumcraft", "create_mesh");
    private static final ResourcePack.Extension<MeshPack> MESH_PACK = new ResourcePack.Extension<>() {
        @Override public Key getKey() { return ID; }
        @Override public MeshPack create(ResourcePack pack) { return new MeshPack(); }
    };

    // Fabric calls this before BlueMap starts its resource loader. Both hooks are internal to BlueMap 5.29.
    public static void register() {
        ResourcePack.Extension.REGISTRY.register(MESH_PACK);
        BlockRendererType.REGISTRY.register(new BlockRendererType.Impl(ID, CreateMeshRenderer::new));
    }

    private final ResourcePack resources;
    private final TextureGallery gallery;
    private final RenderSettings settings;
    private final VectorM3f normal = new VectorM3f(0, 0, 0);
    private final Color topColor = new Color();

    private CreateMeshRenderer(ResourcePack resources, TextureGallery gallery, RenderSettings settings) {
        this.resources = resources;
        this.gallery = gallery;
        this.settings = settings;
    }

    @Override
    public void render(BlockNeighborhood block, Variant variant, TileModelView view, Color blockColor) {
        MeshGroup[] groups = resources.getExtension(MESH_PACK).meshes.get(variant.getModel());
        if (groups == null) throw new IllegalStateException("No Create mesh for " + variant.getModel());

        int start = view.getStart();
        float opacity = 0;
        for (MeshGroup group : groups) {
            int material = gallery.get(group.texture());
            Texture texture = resources.getTextures().get(group.texture());
            float[] vertices = group.vertices();
            for (int i = 0; i < vertices.length; i += 15) {
                if (!setNormal(vertices, i, variant)) continue;
                if (settings.isRenderTopOnly() && normal.y < 0.01f) continue;
                LightData neighbor = neighborLight(block);
                LightData own = block.getLightData();
                int sky = Math.max(neighbor.getSkyLight(), own.getSkyLight());
                int light = Math.max(neighbor.getBlockLight(), own.getBlockLight());
                if (block.isRemoveIfCave() && (settings.isCaveDetectionUsesBlockLight() ? Math.max(sky, light) : sky) == 0) continue;
                emit(view, vertices, i, material, sky, light);
                if (normal.y > 0.01f && texture != null) {
                    topColor.set(texture.getColorPremultiplied());
                    float brightness = Math.max(sky, light) / 15f;
                    brightness = settings.getAmbientLight() + (1 - settings.getAmbientLight()) * brightness;
                    topColor.r *= brightness;
                    topColor.g *= brightness;
                    topColor.b *= brightness;
                    opacity = Math.max(opacity, topColor.a);
                    blockColor.add(topColor);
                }
            }
        }
        view.initialize(start);
        if (variant.isTransformed()) view.transform(variant.getTransformMatrix());
        if (blockColor.a > 0) {
            blockColor.flatten().straight();
            blockColor.a = opacity;
        }
    }

    private boolean setNormal(float[] vertices, int i, Variant variant) {
        float ax = vertices[i + 5] - vertices[i];
        float ay = vertices[i + 6] - vertices[i + 1];
        float az = vertices[i + 7] - vertices[i + 2];
        float bx = vertices[i + 10] - vertices[i];
        float by = vertices[i + 11] - vertices[i + 1];
        float bz = vertices[i + 12] - vertices[i + 2];
        normal.set(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
        if (normal.lengthSquared() == 0) return false;
        normal.normalize();
        if (variant.isTransformed()) normal.rotateAndScale(variant.getTransformMatrix());
        return true;
    }

    private LightData neighborLight(BlockNeighborhood block) {
        float x = Math.abs(normal.x), y = Math.abs(normal.y), z = Math.abs(normal.z);
        if (y >= x && y >= z) return block.getNeighborBlock(0, normal.y > 0 ? 1 : -1, 0).getLightData();
        if (x >= z) return block.getNeighborBlock(normal.x > 0 ? 1 : -1, 0, 0).getLightData();
        return block.getNeighborBlock(0, 0, normal.z > 0 ? 1 : -1).getLightData();
    }

    private static void emit(TileModelView view, float[] v, int i, int material, int sky, int light) {
        int face = view.add(1);
        TileModel tile = view.getTileModel();
        tile.setPositions(face, v[i], v[i + 1], v[i + 2], v[i + 5], v[i + 6], v[i + 7], v[i + 10], v[i + 11], v[i + 12]);
        tile.setUvs(face, v[i + 3], v[i + 4], v[i + 8], v[i + 9], v[i + 13], v[i + 14]);
        tile.setMaterialIndex(face, material);
        tile.setColor(face, 1, 1, 1);
        tile.setAOs(face, 1, 1, 1);
        tile.setSunlight(face, sky);
        tile.setBlocklight(face, light);
    }

    private record MeshGroup(Key texture, float[] vertices) {}

    private static final class MeshPack implements ResourcePackExtension {
        private final Map<Key, MeshGroup[]> meshes = new HashMap<>();
        private final Set<Key> textures = new HashSet<>();

        @Override
        public void loadResources(Iterable<Path> roots) throws IOException {
            for (Path root : roots) {
                Path file = root.resolve("assets/cumcraft/create-meshes.bin");
                if (!Files.isRegularFile(file)) continue;
                try (DataInputStream in = new DataInputStream(new BufferedInputStream(Files.newInputStream(file)))) {
                    readMeshes(in);
                }
                return;
            }
        }

        private void readMeshes(DataInputStream in) throws IOException {
            if (in.readInt() != 0x434d5331) throw new IOException("Unsupported Cumcraft Create mesh pack format");
            int count = in.readInt();
            for (int i = 0; i < count; i++) {
                Key id = Key.parse(in.readUTF());
                MeshGroup[] groups = new MeshGroup[in.readInt()];
                for (int j = 0; j < groups.length; j++) {
                    Key texture = Key.parse(in.readUTF());
                    float[] vertices = new float[in.readInt() * 15];
                    for (int k = 0; k < vertices.length; k++) vertices[k] = in.readFloat();
                    groups[j] = new MeshGroup(texture, vertices);
                    textures.add(texture);
                }
                meshes.put(id, groups);
            }
        }

        @Override public Set<Key> collectUsedTextureKeys() { return textures; }
    }
}
