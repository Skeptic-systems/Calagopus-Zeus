#!/usr/bin/env bash
# Installs the AI service of Zeus on the host of the panel. Run it as root:
#
#   sudo bash data/zeus-ai/setup/install.sh          (in the folder of your compose.yml)
#
#   --url URL     where this host reaches the panel, http://127.0.0.1:8000 if left out
#   --group GID   also allow this group to use the service, if the panel does not run as root
#   --remove      remove the service again; chats, texts and the Codex login are kept
set -euo pipefail

fail() { echo "Error: $*" >&2; exit 1; }

setup="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
shared="$(dirname "$setup")"
home=/var/lib/zeus-ai
unit=/etc/systemd/system/zeus-ai.service
url='' group='' remove=''

while [ $# -gt 0 ]; do
  case "$1" in
    --url) url="${2:?--url needs a value}"; shift 2 ;;
    --group) group="${2:?--group needs a value}"; shift 2 ;;
    --remove) remove=1; shift ;;
    *) fail "unknown option $1" ;;
  esac
done

[ "$(id -u)" = 0 ] || fail 'run this script as root (sudo)'
command -v systemctl >/dev/null || fail 'this host does not use systemd'

if [ -n "$remove" ]; then
  systemctl disable --now zeus-ai.service 2>/dev/null || true
  rm -f "$unit" "$shared/bridge.sock"
  systemctl daemon-reload
  echo "The service was removed. Chats and texts are still in $home, the Codex login is in /root/.codex."
  exit 0
fi

[ -z "$url" ] || [[ "$url" =~ ^https?://[A-Za-z0-9.:/_-]+$ ]] || fail 'the address of the panel is not valid'
[ -z "$group" ] || [[ "$group" =~ ^[0-9]+$ ]] || fail '--group needs a number'
[[ "$shared" =~ ^[A-Za-z0-9._/@+-]+$ ]] || fail "the path $shared contains characters systemd cannot handle"

if ! command -v python3 >/dev/null; then
  echo 'Installing python3 ...'
  if command -v apt-get >/dev/null; then apt-get update -q && apt-get install -y -q --no-install-recommends python3 ca-certificates
  elif command -v dnf >/dev/null; then dnf install -y -q python3 ca-certificates
  elif command -v zypper >/dev/null; then zypper -n install python3 ca-certificates
  elif command -v pacman >/dev/null; then pacman -Sy --noconfirm python ca-certificates
  else fail 'python3 is missing, please install it'; fi
fi
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || fail 'python3 has to be 3.9 or newer'

# Keep what was chosen in an earlier installation.
old() { [ -f "$unit" ] && sed -n "s/^Environment=$1=//p" "$unit" || true; }
url="${url:-$(old ZEUS_AI_PANEL_URL)}"
group="${group:-$(old ZEUS_AI_GROUP)}"

install -d -m 700 "$home" "$home/bridge" "$home/admin" "$home/users"
install -m 600 "$setup/bridge.py" "$setup/panel_mcp.py" "$home/bridge/"
# Texts that were changed are never overwritten.
[ -e "$home/admin/AGENTS.md" ] || install -m 600 "$setup/agents.md" "$home/admin/AGENTS.md"
# The memory was called memore.md at first.
if [ -e "$home/admin/memore.md" ] && [ ! -e "$home/admin/memory.md" ]; then
  mv "$home/admin/memore.md" "$home/admin/memory.md"
  sed -i 's/memore\.md/memory.md/g' "$home/admin/AGENTS.md" "$home/admin/memory.md"
fi
[ -e "$home/admin/memory.md" ] || install -m 600 "$setup/memory.md" "$home/admin/memory.md"
[ -e "$home/users/AGENTS.md" ] || install -m 600 "$setup/users.md" "$home/users/AGENTS.md"

cat > "$unit" <<UNIT
[Unit]
Description=Zeus AI (connects the panel with Codex)
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/bin/env python3 $home/bridge/bridge.py
Environment=PYTHONUNBUFFERED=1
Environment=ZEUS_AI_HOME=$home
Environment=ZEUS_AI_SHARED=$shared
Environment=ZEUS_AI_PANEL_URL=${url:-http://127.0.0.1:8000}
Environment=ZEUS_AI_GROUP=${group:-0}
Restart=always
RestartSec=2
TimeoutStopSec=20

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --quiet zeus-ai.service
systemctl restart zeus-ai.service

for _ in $(seq 20); do [ -S "$shared/bridge.sock" ] && break; sleep 0.5; done
[ -S "$shared/bridge.sock" ] || { journalctl -u zeus-ai -n 20 --no-pager >&2 || true; fail 'the service did not start'; }

echo 'Done. The AI service is running.'
command -v codex >/dev/null || echo 'Codex is being installed in the background now. The panel shows the progress.'
echo 'Connect your account in the panel (Admin > AI > Connection), or here with:  codex login --device-auth'
