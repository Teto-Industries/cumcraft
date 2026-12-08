package army.cumcraft.bluemap;

import com.mojang.authlib.GameProfile;
import com.mojang.authlib.minecraft.MinecraftProfileTexture;
import de.bluecolored.bluemap.api.BlueMapAPI;
import de.bluecolored.bluemap.api.plugin.SkinProvider;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;

public final class PlayerProfileSkins {
    // Profile texture URLs are untrusted; only fetch content-addressed Mojang textures.
    private static final Pattern TEXTURE_URL = Pattern.compile("https?://textures\\.minecraft\\.net/texture/[0-9a-f]{1,64}");
    private static volatile MinecraftServer server;

    public static void register() {
        ServerLifecycleEvents.SERVER_STARTING.register(starting -> server = starting);
        ServerLifecycleEvents.SERVER_STOPPING.register(stopping -> server = null);
        BlueMapAPI.onEnable(api -> {
            var plugin = api.getPlugin();
            SkinProvider original = plugin.getSkinProvider();
            plugin.setSkinProvider(player -> {
                Optional<BufferedImage> skin = load(player);
                if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException("Interrupted while loading player skin");
                return skin.isPresent() ? skin : original.load(player);
            });
        });
    }

    private static Optional<BufferedImage> load(UUID playerId) throws IOException {
        MinecraftServer current = server;
        if (current == null) return Optional.empty();
        try {
            // Player list access belongs to the server thread, not BlueMap's worker.
            GameProfile profile = current.submit(() -> {
                ServerPlayer player = current.getPlayerList().getPlayer(playerId);
                return player == null ? null : player.getGameProfile();
            }).get(5, TimeUnit.SECONDS);
            if (profile == null) return Optional.empty();
            MinecraftProfileTexture skin = current.services().sessionService().getTextures(profile).skin();
            if (skin == null || !TEXTURE_URL.matcher(skin.getUrl()).matches()) return Optional.empty();
            HttpURLConnection connection = (HttpURLConnection) URI.create(skin.getUrl().replaceFirst("^http:", "https:")).toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            try {
                if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) return Optional.empty();
                try (InputStream input = connection.getInputStream()) {
                    BufferedImage image = ImageIO.read(input);
                    return image != null && image.getWidth() >= 48 && image.getHeight() >= 16
                        ? Optional.of(image) : Optional.empty();
                }
            } finally {
                connection.disconnect();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new InterruptedIOException("Interrupted while obtaining player profile");
        } catch (ExecutionException | TimeoutException | IOException e) {
            return Optional.empty();
        }
    }
}
