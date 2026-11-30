import argparse
import json
import re
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile


def update_settings(path, settings):
    original = path.read_text() if path.exists() else ""
    updated = original
    for key, value in settings.items():
        # EasyAuth writes these top-level HOCON settings on their own lines.
        assignment = f"{key}={json.dumps(value)}"
        updated, matches = re.subn(
            rf"^{key}[ \t]*[:=].*$", lambda _: assignment, updated, flags=re.MULTILINE
        )
        if not matches:
            updated = updated.rstrip("\n") + ("\n" if updated else "") + assignment + "\n"
    if updated == original:
        return

    with NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as temp:
        pending = Path(temp.name)
        try:
            temp.write(updated)
            temp.close()
            pending.replace(path)
        finally:
            pending.unlink(missing_ok=True)


def configure_easyauth(directory, password_file, global_password_only):
    policy = {"premium-auto-login": not global_password_only, "session-timeout": 86400}
    directory.mkdir(parents=True, exist_ok=True)
    update_settings(directory / "extended.conf", {"forced-offline-uuid": True})
    if password_file is not None:
        password = password_file.read_text().removesuffix("\n")
        if not password or "\n" in password:
            sys.exit("EasyAuth password file must contain a single nonempty line")
        update_settings(directory / "technical.conf", {"global-password": password})
        policy.update({
            "enable-global-password": True,
            "single-use-global-password": not global_password_only,
        })
    update_settings(directory / "main.conf", policy)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--global-password-only", action="store_true")
    parser.add_argument("password_file", nargs="?", type=Path)
    args = parser.parse_args()
    if args.global_password_only and args.password_file is None:
        parser.error("--global-password-only requires a password file")
    configure_easyauth(Path("config/EasyAuth"), args.password_file, args.global_password_only)
