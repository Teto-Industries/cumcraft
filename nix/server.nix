{
  config,
  lib,
  pkgs,
  ...
}:

let
  inherit (config.services.cumcraft) bluemap;
  # Keep spark on the server: FabricExporter needs its API for minecraft_tps and minecraft_mspt.
  allMods = builtins.fromJSON (builtins.readFile ../mods.json);
  bluemapJarName = "bluemap-5.30-fabric.jar";
  mods = lib.filterAttrs (
    name: mod: lib.elem "server" mod.sides && (name != bluemapJarName || bluemap.enable)
  ) allMods;
  fetchMod =
    name: mod:
    pkgs.fetchurl {
      inherit name;
      inherit (mod) url hash;
    };
  # BlueMap scans mods/, not Fabric's .cumcraft-mods. Create Fly ships its assets in the client jar.
  bluemapPacks = lib.filterAttrs (
    name: mod:
    lib.hasPrefix "FarmersDelight-" name && lib.elem "server" mod.sides
    || lib.hasPrefix "teto-create-fly-" name && lib.elem "client" mod.sides
  ) allMods;
  metadata = builtins.fromJSON (builtins.readFile ../server.json);
  minecraftSuffix = lib.replaceStrings [ "." ] [ "_" ] metadata.minecraft;
  fabricPackage = "fabric-${minecraftSuffix}";
  managedConfigs = "${../config}";
  pythonWithTomlkit = pkgs.python3.withPackages (ps: [ ps.tomlkit ]);
  bluemapEmbed = pkgs.runCommand "cumcraft-embed.js" { nativeBuildInputs = [ pkgs.bun ]; } ''
    bun build --target=browser --format=iife --outfile="$out" ${./bluemap/cumcraft-embed.ts}
  '';
  createClientJar =
    (lib.findFirst (entry: lib.hasPrefix "teto-create-fly-" entry.name)
      (throw "Create Fly client assets are required by the BlueMap mesh converter")
      (lib.mapAttrsToList (name: mod: lib.nameValuePair name (fetchMod name mod)) bluemapPacks)
    ).value;
  bluemapCreateOverrides = pkgs.runCommand "bluemap-create-overrides" { } ''
    ${pkgs.python3}/bin/python3 ${./bluemap/build-create-overrides.py} ${createClientJar} "$out"
  '';
  bluemapCreateRenderer =
    pkgs.runCommand "cumcraft-create-meshes.jar" { nativeBuildInputs = [ pkgs.jdk25_headless ]; }
      ''
        mkdir classes
        cp ${./bluemap/CreateMeshRenderer.java} CreateMeshRenderer.java
        javac -cp ${fetchMod bluemapJarName allMods.${bluemapJarName}} -d classes CreateMeshRenderer.java
        cp ${./bluemap/create-mesh-fabric.mod.json} classes/fabric.mod.json
        jar --create --date=1980-01-01T00:00:02Z --file "$out" -C classes .
      '';
  fabricApi = lib.findFirst (
    name: lib.hasPrefix "fabric-api-" name
  ) (throw "Fabric API is required") (builtins.attrNames mods);
  bluemapPlayerProfileSkins =
    pkgs.runCommand "cumcraft-player-profile-skins.jar"
      {
        nativeBuildInputs = [
          pkgs.jdk25_headless
          pkgs.unzip
        ];
      }
      ''
        mkdir deps classes
        unzip -jq ${
          pkgs.vanillaServers."vanilla-${minecraftSuffix}"
        }/lib/minecraft/server.jar 'META-INF/versions/*/*.jar' 'META-INF/libraries/*.jar' -d deps
        unzip -jq ${
          fetchMod fabricApi mods.${fabricApi}
        } 'META-INF/jars/fabric-api-base-*.jar' 'META-INF/jars/fabric-lifecycle-events-v1-*.jar' -d deps
        cp ${./bluemap/PlayerProfileSkins.java} PlayerProfileSkins.java
        javac -cp 'deps/*:${
          fetchMod bluemapJarName allMods.${bluemapJarName}
        }' -d classes PlayerProfileSkins.java
        cp ${./bluemap/player-profile-skins-fabric.mod.json} classes/fabric.mod.json
        jar --create --date=1980-01-01T00:00:02Z --file "$out" -C classes .
      '';
  inherit (config.services.cumcraft.easyAuth) passwordFile;
in
{
  options.services.cumcraft = {
    enable = lib.mkEnableOption "Cumcraft Minecraft server";
    bluemap = {
      enable = lib.mkEnableOption "BlueMap, accepting its download and use of Mojang Minecraft client assets";
      livePlayers = lib.mkEnableOption "publication of live player locations on the BlueMap web map";
    };
    easyAuth.passwordFile = lib.mkOption {
      type = lib.types.nullOr lib.types.str;
      default = null;
      description = ''
        Runtime path to the EasyAuth global password used for registration by
        players who do not use premium auto-login. If unset, Cumcraft leaves
        the existing global-password settings alone.
      '';
    };
  };

  config = lib.mkIf config.services.cumcraft.enable {
    services.minecraft-servers = {
      enable = true;
      eula = true;
      openFirewall = false;
      servers.cum = {
        enable = true;
        autoStart = true;
        package = pkgs.fabricServers.${fabricPackage}.override {
          loaderVersion = metadata.fabricLoader;
          jre_headless = pkgs.jdk25_headless;
        };
        jvmOpts = "-Xms2G -Xmx4G -XX:MaxDirectMemorySize=1G -XX:MaxMetaspaceSize=512M -Dfabric.modsFolder=.cumcraft-mods";
        serverProperties = {
          difficulty = "normal";
          player-idle-timeout = 0;
          spawn-protection = 0;
          server-port = metadata.server.port;
          motd = "<3";
          online-mode = true;
          max-players = 10;
          white-list = true;
          enable-status = true;
          hide-online-players = true;
          allow-flight = true;
          sync-chunk-writes = false;
        };
        symlinks = {
          ".cumcraft-mods" = pkgs.linkFarm "cumcraft-mods" (
            lib.mapAttrsToList (name: mod: {
              inherit name;
              path = fetchMod name mod;
            }) mods
            ++ lib.optional bluemap.enable {
              name = "cumcraft-create-meshes.jar";
              path = bluemapCreateRenderer;
            }
            ++ lib.optional (bluemap.enable && bluemap.livePlayers) {
              name = "cumcraft-player-profile-skins.jar";
              path = bluemapPlayerProfileSkins;
            }
          );
        }
        // lib.optionalAttrs bluemap.enable (
          lib.mapAttrs' (
            name: mod: lib.nameValuePair "config/bluemap/packs/${name}" (fetchMod name mod)
          ) bluemapPacks
          // {
            # BlueMap gives alphabetically later packs priority over the mod jars.
            "config/bluemap/packs/zz-cumcraft-create" = bluemapCreateOverrides;
          }
        );
        extraStartPre = ''
          while IFS= read -r -d "" source; do
            install -CDm 0644 "$source" "config/''${source#${managedConfigs}/}"
          done < <(find ${lib.escapeShellArg managedConfigs} -type f -print0)

          ${lib.optionalString bluemap.enable ''
            for source in ${./bluemap/config}/*.conf; do
              install -CDm 0644 "$source" "config/bluemap/$(basename "$source")"
            done
            install -CDm 0644 ${pkgs.writeText "bluemap-plugin.conf" ''
              live-player-markers: ${lib.boolToString bluemap.livePlayers}
              skin-download: ${lib.boolToString bluemap.livePlayers}
            ''} config/bluemap/plugin.conf
            install -CDm 0644 ${bluemapEmbed} bluemap/web/cumcraft-embed.js
          ''}

          ${pythonWithTomlkit}/bin/python3 ${./configure-distant-horizons.py} ${./distant-horizons.toml}

          ${pkgs.python3}/bin/python3 ${./configure-easyauth.py} ${
            lib.optionalString (passwordFile != null) (lib.escapeShellArg passwordFile)
          }

          if [ ! -e server-icon.png ] && [ ! -L server-icon.png ]; then
            cp ${../server-icon.png} server-icon.png
            chmod u+w server-icon.png
          fi
        '';
      };
    };
  };
}
