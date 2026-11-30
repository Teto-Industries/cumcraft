{
  config,
  lib,
  pkgs,
  ...
}:

let
  inherit (config.services.cumcraft) bluemap serverName extraMods;
  mods = lib.filterAttrs (
    name: mod: lib.elem "server" mod.sides && (name != "bluemap-5.29-fabric.jar" || bluemap.enable)
  ) (builtins.fromJSON (builtins.readFile ../mods.json));
  metadata = builtins.fromJSON (builtins.readFile ../server.json);
  fabricPackage = "fabric-${lib.replaceStrings [ "." ] [ "_" ] metadata.minecraft}";
  managedConfigs = "${../config}";
  pythonWithTomlkit = pkgs.python3.withPackages (ps: [ ps.tomlkit ]);
  bluemapEmbed = pkgs.runCommand "cumcraft-embed.js" { nativeBuildInputs = [ pkgs.bun ]; } ''
    bun build --target=browser --format=iife --outfile="$out" ${./bluemap/cumcraft-embed.ts}
  '';
  inherit (config.services.cumcraft.easyAuth) passwordFile globalPasswordOnly;
in
{
  options.services.cumcraft = {
    enable = lib.mkEnableOption "Cumcraft Minecraft server";
    serverName = lib.mkOption {
      type = lib.types.str;
      default = "cum";
      description = "The Minecraft server instance name.";
    };
    extraMods = lib.mkOption {
      type = lib.types.attrsOf lib.types.package;
      default = { };
      description = "Additional server mod packages keyed by their jar filenames.";
    };
    bluemap = {
      enable = lib.mkEnableOption "BlueMap, accepting its download and use of Mojang Minecraft client assets";
      livePlayers = lib.mkEnableOption "publication of live player locations on the BlueMap web map";
    };
    easyAuth.globalPasswordOnly = lib.mkEnableOption "shared-password login, without personal registration or premium auto-login";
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
    assertions = [
      {
        assertion = !globalPasswordOnly || passwordFile != null;
        message = "Cumcraft shared-password login requires services.cumcraft.easyAuth.passwordFile.";
      }
    ];

    services.minecraft-servers = {
      enable = true;
      eula = true;
      openFirewall = false;
      servers.${serverName} = {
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
        symlinks.".cumcraft-mods" = pkgs.linkFarm "cumcraft-mods" (
          lib.mapAttrsToList (name: path: { inherit name path; }) (
            (lib.mapAttrs (
              name: mod:
              pkgs.fetchurl {
                inherit name;
                inherit (mod) url hash;
              }
            ) mods)
            // extraMods
          )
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
              skin-download: false
            ''} config/bluemap/plugin.conf
            install -CDm 0644 ${bluemapEmbed} bluemap/web/cumcraft-embed.js
          ''}

          ${pythonWithTomlkit}/bin/python3 ${./configure-distant-horizons.py} ${./distant-horizons.toml}

          ${pkgs.python3}/bin/python3 ${./configure-easyauth.py} ${
            lib.escapeShellArgs (
              lib.optional globalPasswordOnly "--global-password-only"
              ++ lib.optional (passwordFile != null) passwordFile
            )
          }

          if [ ! -e server-icon.png ] && [ ! -L server-icon.png ]; then
            cp ${../server-icon.png} server-icon.png
            chmod u+w server-icon.png
          fi
        '';
      };
    };

    systemd.services."minecraft-server-${serverName}".path = [
      pkgs.git
      pkgs.git-lfs
    ];
  };
}
