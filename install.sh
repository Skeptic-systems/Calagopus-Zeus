#!/usr/bin/env bash
# Installs, updates and removes Zeus for the Calagopus Panel on Ubuntu and Debian.
#
#   curl -fsSL https://raw.githubusercontent.com/Skeptic-systems/Calagopus-Zeus/main/install.sh | sudo bash
#
# Options, after "sudo bash -s --":
#   --parts LIST   install these without asking, any of theme,ai,games,sleep,roles
#   --yes          answer every question with its default
#   --nightly      allow the nightly version of the panel if the stable one is too old for Zeus
#   --files DIR    use the archives in this folder instead of the latest release
#   --remove       remove Zeus again, the settings stay in the database
set -euo pipefail

REPO=Skeptic-systems/Calagopus-Zeus
PANEL_REPO=https://github.com/calagopus/panel
DATA=/var/lib/calagopus            # the data of a panel without a container
BUILD=/opt/zeus                    # everything needed to build a panel without a container
UNIT=calagopus-panel.service
DROP_IN=/etc/systemd/system/$UNIT.d/zeus.conf
# Each part is an extension of its own, see scripts/packages.mjs.
ALL=(theme ai games sleep roles)
declare -A ID=(
  [theme]=zeus_skeptic_ember
  [ai]=zeus_skeptic_aichat
  [games]=zeus_skeptic_games
  [sleep]=zeus_skeptic_hypnos
  [roles]=zeus_skeptic_roles
)
# Until 0.3 they had these names, and until 0.2 all of them were this one.
declare -A BEFORE=(
  [theme]=dev_skeptic_zeusember
  [ai]=dev_skeptic_zeusai
  [games]=dev_skeptic_zeusgames
  [sleep]=dev_skeptic_zeushypnos
  [roles]=dev_skeptic_zeusroles
)
OLD=dev_skeptic_zeus

parts='' yes='' nightly='' given='' remove='' service='' failure='' reported='' work=''

# --- output -----------------------------------------------------------------

if [ -t 1 ]; then B=$'\e[1m' D=$'\e[2m' R=$'\e[31m' G=$'\e[32m' Y=$'\e[33m' N=$'\e[0m'; else B='' D='' R='' G='' Y='' N=''; fi
step() { echo "${B}>${N} $*"; }
good() { echo "${G}+${N} $*"; }
warn() { echo "${Y}!${N} $*"; }
fail() { failure="$*"; echo "${R}x $*${N}" >&2; exit 1; }

# With --yes the default is the answer. "curl | bash" uses up stdin, so the terminal is asked.
ask() { # question, default (y/n)
  local answer hint='[Y/n]'
  [ "$2" = y ] || hint='[y/N]'
  if [ -n "$yes" ]; then answer=$2; else read -rp "  $1 $hint " answer </dev/tty || answer=$2; fi
  [[ "${answer:-$2}" =~ ^[Yy] ]]
}

# --- helpers ----------------------------------------------------------------

need() { # commands that are in packages of the same name, or "command:package"
  local item missing=()
  for item in "$@"; do command -v "${item%%:*}" >/dev/null || missing+=("${item##*:}"); done
  if [ ${#missing[@]} = 0 ]; then return; fi
  step "Installing ${missing[*]}"
  export DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1
  { apt-get update -qq && apt-get install -y -qq --no-install-recommends "${missing[@]}"; } > "$work/apt.log" 2>&1 ||
    { cat "$work/apt.log" >&2; fail "${missing[*]} could not be installed"; }
}

at_least() { [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]; } # version, minimum
has() { [[ " $parts " == *" $1 "* ]]; }
free_gb() { df -BG --output=avail "$1" | tail -n1 | tr -dc 0-9; }

archive() { echo "${ID[$1]:-$1}.c7s.zip"; } # part

get_archives() { # of the chosen parts
  local name base="https://github.com/$REPO/releases/latest/download"
  if [ -n "$given" ]; then
    for name in $parts; do cp "$given/$(archive "$name")" "$work/" || fail "$given/$(archive "$name") is missing"; done
  else
    step 'Downloading Zeus'
    for name in $parts; do
      curl -fsSL --retry 3 "$base/$(archive "$name")" -o "$work/$(archive "$name")" || fail 'the latest release could not be downloaded'
    done
    curl -fsSL --retry 3 "$base/SHA256SUMS" -o "$work/SHA256SUMS" || fail 'the checksums could not be downloaded'
    (cd "$work" && sha256sum --quiet --ignore-missing -c SHA256SUMS) || fail 'the download is damaged, please try again'
  fi
  # All of them have the same version.
  name="$work/$(archive "${parts%% *}")"
  version="$(unzip -p "$name" backend/Cargo.toml | sed -n 's/^version = "\(.*\)"/\1/p')"
  needs="$(unzip -p "$name" Metadata.toml | sed -n 's/^panel_version = ">=\(.*\)"/\1/p')"
  if [ -z "$version" ] || [ -z "$needs" ]; then fail 'the archive is not Zeus'; fi
}

installed_parts() { # folder with the archives, folder with the choice that was made until 0.2
  local name found=''
  if [ -f "$1/$(archive $OLD)" ]; then
    found="$(cat "$2/parts" 2>/dev/null || echo 'theme ai games sleep') roles"
  fi
  for name in "${ALL[@]}"; do
    if [[ " $found " == *" $name "* ]]; then continue; fi
    if [ -f "$1/$(archive "$name")" ] || [ -f "$1/$(archive "${BEFORE[$name]}")" ]; then found+=" $name"; fi
  done
  echo $found
}

choose_parts() { # what is installed already
  if [ -n "$parts" ]; then return; fi
  local before="${1:-${ALL[*]}}" name question default
  if [ -n "$yes" ]; then parts="$before"; return; fi
  echo
  echo "  ${B}What do you want to install?${N}"
  for name in "${ALL[@]}"; do
    case $name in
      theme) question='Ember theme   - dark look with an island for every game' ;;
      ai)    question='AI chat       - Codex manages servers, runs as root on this host' ;;
      games) question='Game support  - players, settings, mods and backups for 285 games' ;;
      sleep) question='Auto sleep    - stops and suspends servers nobody plays on' ;;
      roles) question='Default role  - every new user starts with the role you choose' ;;
    esac
    default=n
    if [[ " $before " == *" $name "* ]]; then default=y; fi
    if ask "$question" $default; then parts+="$name "; fi
  done
  parts="${parts% }"
  [ -n "$parts" ] || fail 'nothing was chosen'
  echo
}

# Puts the archives of the chosen parts into a folder and takes away the ones of all others.
put_archives() { # folder
  local name
  for name in "${ALL[@]}"; do
    if has "$name"; then install -m 644 "$work/$(archive "$name")" "$1/"; else rm -f -- "${1:?}/$(archive "$name")"; fi
  done
  for name in $OLD "${BEFORE[@]}"; do rm -f -- "${1:?}/$(archive "$name")"; done
}

# The files are in the archive, so this does not have to wait for the panel.
setup_ai() { # data folder of the panel, address of the panel
  local setup="$1/zeus-ai/setup"
  if ! has ai; then
    if [ -f /etc/systemd/system/zeus-ai.service ] && [ -f "$setup/install.sh" ]; then bash "$setup/install.sh" --remove; fi
    return 0
  fi
  if [ ! -d /run/systemd/system ]; then
    warn 'The AI chat needs systemd, so its service was not installed.'
    return 0
  fi
  step 'Setting up the AI service'
  mkdir -p "$setup"
  unzip -qjo "$work/$(archive ai)" 'backend/src/modules/ai/host/*' -d "$setup"
  bash "$setup/install.sh" --url "$2" || warn 'The AI service could not be installed. Run this installer again to retry.'
}

allow_nightly() { # what is there
  warn "Zeus $version needs panel $needs, but $1."
  if [ -z "$nightly" ]; then
    [ -z "$yes" ] || fail 'add --nightly to use the nightly version of the panel'
    echo '  The nightly version is not meant for production, and there is no way back without a backup'
    echo '  of the database.'
    ask 'Switch the panel to the nightly version?' n || fail "install Zeus again when panel $needs is released"
  fi
  nightly=1
}

# --- panel in a container ---------------------------------------------------

label() { docker inspect -f "{{index .Config.Labels \"com.docker.compose.$1\"}}" "$container"; }
mount_of() { docker inspect -f "{{range .Mounts}}{{if eq .Destination \"$1\"}}{{.Source}}{{end}}{{end}}" "$container"; }
env_of() { docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$container" | sed -n "s/^$1=//p" | tail -n1; }
heavy_version() { docker run --rm --entrypoint sed "$1" -n 's/^package.version = "\(.*\)"/\1/p' /app/repo/Cargo.toml; } # image

find_containers() {
  command -v docker >/dev/null || return 0
  local id
  for id in $(docker ps -q 2>/dev/null); do
    container=$id
    # Wings and its helpers have the same marker, but no database.
    if [[ "$(env_of OCI_CONTAINER)" == official* ]] && [ -n "$(env_of DATABASE_URL)" ]; then echo "$id"; fi
  done
}

# Remembered at the start, because the container is replaced on the way.
read_compose() {
  project="$(label project)" folder="$(label project.working_dir)" web="$(label service)"
  IFS=, read -ra files <<< "$(label project.config_files)"
}

compose() {
  local args=() one
  for one in "${files[@]}"; do args+=(-f "$one"); done
  docker compose --project-directory "$folder" -p "$project" "${args[@]}" "$@"
}

heavy_tag() { # tag, prints the variant that can build extensions
  case $1 in
    *heavy*) echo "$1" ;;
    latest) echo heavy ;;
    latest-pre) echo heavy-pre ;;
    aio) echo heavy-aio ;;
    aio-pre) echo heavy-aio-pre ;;
    *-aio) echo "${1%-aio}-heavy-aio" ;;
    *) echo "$1-heavy" ;;
  esac
}

pull() { # image
  step "Downloading $1, this can take a while"
  docker pull -q "$1" >/dev/null || fail "the image $1 could not be downloaded"
  found="$(heavy_version "$1")"
}

# Changes the compose file the way the documentation of the panel describes it.
switch_image() {
  local image name tag target one mounts='' changed='' config
  image="$(docker inspect -f '{{.Config.Image}}' "$container")"
  image="${image%@*}" name="${image%:*}" tag="${image##*:}"
  if [ "$name" = "$image" ]; then tag=latest; fi
  target="$(heavy_tag "$tag")"

  if [ "$target" != "$tag" ]; then
    echo '  Only the "heavy" image of the panel can build extensions. It needs about 10 GB of disk space.'
    echo '  Your data and settings stay.'
    ask "Switch from $name:$tag to $name:$target?" y || fail 'Zeus needs the heavy image'
  fi
  pull "$name:$target"
  if ! at_least "${found:-0}" "$needs"; then
    allow_nightly "$name:$target has ${found:-an unknown version}"
    if [[ $target == *aio* ]]; then target='nightly-heavy-aio'; else target='nightly-heavy'; fi
    pull "$name:$target"
    at_least "${found:-0}" "$needs" || fail "the nightly panel is too old as well (${found:-unknown})"
  fi

  if [ -z "$(mount_of /app/extensions)" ]; then mounts=yes; fi
  if [ "$target" != "$tag" ] || [ -n "$mounts" ]; then
    for one in "${files[@]}"; do
      grep -qE "^\s*image:\s*[\"']?$name(:$tag)?[\"']?\s*(#.*)?$" "$one" || continue
      cp -p "$one" "$one.before-zeus"
      awk -v name="$name" -v target="$target" -v mounts="$mounts" '
        $1 == "image:" && $2 ~ "^[\"\047]?" name "(:[^\"\047]*)?[\"\047]?$" { sub(/image:.*/, "image: " name ":" target); print; next }
        { print }
        mounts && /^ *- *["\047]?[^:]+:\/var\/lib\/calagopus\/?["\047]?( *#.*)?$/ {
          indent = $0; sub(/-.*/, "", indent)
          print indent "- ./build/binaries:/app/binaries"
          print indent "- ./build/translations:/app/translations"
          print indent "- ./build/extensions:/app/extensions"
          print indent "- ./build/extension-migrations:/app/repo/database/extension-migrations"
        }' "$one.before-zeus" > "$one"
      changed="$one"
      break
    done
    # Compose itself decides whether the result is right.
    config="$(compose config 2>/dev/null || true)"
    if [ -z "$changed" ] || [[ $config != *"$name:$target"* ]] || [[ $config != *"/app/extensions"* ]]; then
      if [ -n "$changed" ]; then mv "$changed.before-zeus" "$changed"; fi
      fail 'your compose file could not be changed automatically. Follow
  https://calagopus.com/docs/panel/extensions/switching-to-the-heavy-image and run this installer again'
    fi
    good "Changed $changed, the old file is $changed.before-zeus"
  fi

  step 'Starting the new image'
  compose up -d "$web" >/dev/null 2>&1 || { compose up -d "$web" >&2 || true; fail 'the new image could not be started'; }
  container="$(compose ps -q "$web")"
}

restart_container() {
  since="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  docker restart -t 40 "$container" >/dev/null
}

# The panel starts with its old version and builds the new one in the background.
wait_for_build() { # folder with the binaries
  local key='' failed='' start=$SECONDS
  step 'Building the panel with Zeus. The panel stays online, this takes a few minutes.'
  while :; do
    if [ -z "$key" ]; then
      key="$(docker logs --since "$since" "$container" 2>&1 | sed -n 's/.*cache key \([0-9A-Za-z_-]\{8,\}\).*/\1/p' | tail -n1)"
    else
      failed="$1/.state/failed/$key"
      if grep -qs '"verified": true' "$1"/*/"$key"/build.json; then break; fi
      if [ -f "$failed/build.json" ]; then
        echo; tail -n 15 "$failed/build.log" >&2 || true
        fail "the build failed: $(sed -n 's/.*"failure_reason": "\(.*\)",/\1/p' "$failed/build.json"). The panel still runs without this version of Zeus"
      fi
    fi
    if [ "$(docker inspect -f '{{.State.Running}}' "$container")" != true ] && [ $((SECONDS - start)) -gt 60 ]; then
      fail "the panel does not run, look at: docker logs $container"
    fi
    if [ -t 1 ]; then printf '\r  %s%dm %02ds%s ' "$D" $(((SECONDS - start) / 60)) $(((SECONDS - start) % 60)) "$N"; fi
    sleep 3
  done
  if [ -t 1 ]; then printf '\r'; fi
}

container_address() {
  local port address
  port="$(env_of PORT)"; port="${port:-8000}"
  address="$(docker port "$container" "$port/tcp" 2>/dev/null | grep -v '^\[' | head -n1 | sed 's/^0\.0\.0\.0:/127.0.0.1:/' || true)"
  echo "http://${address:-127.0.0.1:$port}"
}

install_container() {
  local extensions data
  read_compose
  data="$(mount_of /var/lib/calagopus)"
  [ -n "$data" ] || fail 'the panel has no folder mounted at /var/lib/calagopus'

  if [ -n "$remove" ]; then
    extensions="$(mount_of /app/extensions)"
    [ -n "$extensions" ] || fail 'this panel has no extensions'
    parts=none
    setup_ai "$data" ''
    put_archives "$extensions"
    rm -f -- "${data:?}/zeus/parts"
    restart_container
    good 'Zeus was removed. The panel now builds itself without it.'
    return
  fi

  choose_parts "$(installed_parts "$(mount_of /app/extensions)" "$data/zeus")"
  get_archives
  if [ "$(free_gb "$data")" -lt 10 ]; then warn "Only $(free_gb "$data") GB of disk space are free, 10 GB are recommended."; fi
  if [[ "$(env_of OCI_CONTAINER)" != *heavy* ]] || ! at_least "$(heavy_version "$(docker inspect -f '{{.Image}}' "$container")")" "$needs"; then
    [ -n "$project" ] || fail 'the panel was not started with docker compose. Switch it to the "heavy" image first:
  https://calagopus.com/docs/panel/extensions/switching-to-the-heavy-image'
    docker compose version >/dev/null 2>&1 || fail 'the compose plugin of docker is missing'
    switch_image
  fi

  extensions="$(mount_of /app/extensions)"
  [ -n "$extensions" ] || fail 'the panel has no folder mounted at /app/extensions'
  put_archives "$extensions"
  rm -f -- "${data:?}/zeus/parts"
  restart_container
  setup_ai "$data" "$(container_address)"
  wait_for_build "$(mount_of /app/binaries)"
}

# --- panel without a container ----------------------------------------------

stock_binary() { # the one the panel was installed with
  local unit
  unit="$(systemctl show -p FragmentPath --value "$UNIT" 2>/dev/null || true)"
  if [ -n "$unit" ]; then sed -n 's/^ExecStart=\([^ ]*\).*/\1/p' "$unit" | head -n1; fi
}

# The commands of the panel want a configuration, but the ones used here do nothing with it.
panel() { # binary, arguments
  env APP_ENCRYPTION_KEY=not-used-by-any-of-these-commands DATABASE_URL=postgresql://localhost REDIS_URL=redis://localhost "$@"
}

# The panel shows this while an update is being installed.
status() { # state, step, message
  local message=null
  reported=1
  if [ -n "${3:-}" ]; then message="\"$(tr -d '"\\\n' <<< "$3")\""; fi
  mkdir -p "$DATA/zeus"
  printf '{"state":"%s","step":"%s","message":%s}\n' "$1" "$2" "$message" > "$DATA/zeus/status.json.new"
  mv "$DATA/zeus/status.json.new" "$DATA/zeus/status.json"
}

# Everything is in its own folder, nothing of it gets into the way of the system.
get_tools() {
  need git xz:xz-utils cc:build-essential perl pkg-config
  export HOME=$BUILD/home CARGO_HOME=$BUILD/cargo RUSTUP_HOME=$BUILD/rustup SQLX_OFFLINE=true
  # CI keeps pnpm from asking questions, but Zeus still has to get into its lockfile.
  export CI=true pnpm_config_frozen_lockfile=false
  export PATH="$BUILD/node/bin:$CARGO_HOME/bin:$PATH"
  mkdir -p "$HOME"
  if ! "$BUILD/node/bin/pnpm" --version >/dev/null 2>&1; then
    step 'Installing Node.js'
    local arch=x64 name sums
    if [ "$(uname -m)" = aarch64 ]; then arch=arm64; fi
    sums="$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt)"
    name="$(grep -o "node-v[0-9.]*-linux-$arch.tar.xz" <<< "$sums" | head -n1)"
    curl -fsSL "https://nodejs.org/dist/latest-v24.x/$name" -o "$work/$name"
    (cd "$work" && grep " $name\$" <<< "$sums" | sha256sum --quiet -c -) || fail 'the download of Node.js is damaged'
    mkdir -p "$BUILD/node"
    tar -xJf "$work/$name" -C "$BUILD/node" --strip-components=1
    npm install -g --silent pnpm@11 || fail 'pnpm could not be installed'
  fi
  if [ ! -x "$CARGO_HOME/bin/rustup" ]; then
    step 'Installing Rust'
    curl -fsSL https://sh.rustup.rs | sh -s -- -y -q --no-modify-path --profile minimal >/dev/null 2>&1 || fail 'Rust could not be installed'
  fi
  rustup update stable --no-self-update >/dev/null 2>&1 || true
}

# Finds the source that fits to the installed panel.
choose_source() {
  local installed latest
  installed="$(panel "$stock" version 2>/dev/null | sed -n 's/.*(backend) \([^ ]*\).*/\1/p')"
  if at_least "${installed%%:*}" "$needs"; then
    # A nightly build knows its commit, a release has a tag.
    source_ref="release-${installed%%:*}"
    if [[ $installed == *:*@main ]]; then
      installed="${installed#*:}"
      source_ref="$(curl -fsSL -H 'Accept: application/vnd.github.sha' "${PANEL_REPO/github.com/api.github.com/repos}/commits/${installed%@*}")" ||
        fail "the source of the installed panel (${installed}) was not found"
    fi
    return
  fi
  latest="$(git ls-remote --tags "$PANEL_REPO" 'release-*' | sed -n 's#.*refs/tags/release-\([0-9.]*\)$#\1#p' | sort -V | tail -n1)"
  if at_least "$latest" "$needs"; then
    source_ref="release-$latest"
    return
  fi
  # Agreed to at the first installation.
  if [ -n "$service" ]; then nightly=1; fi
  allow_nightly "the newest release is $latest"
  source_ref=main
}

run_logged() { # command, its output goes into the log
  if "$@" >> "$BUILD/build.log" 2>&1; then return; fi
  tail -n 25 "$BUILD/build.log" >&2
  fail "the build failed, the whole log is $BUILD/build.log"
}

jobs_for_memory() { # 2 GB for each job, like the panel does it
  local jobs
  jobs=$(($(sed -n 's/^MemAvailable: *\([0-9]*\).*/\1/p' /proc/meminfo) / 2097152))
  if [ "$jobs" -lt 1 ]; then jobs=1; fi
  if [ "$jobs" -gt "$(nproc)" ]; then jobs="$(nproc)"; fi
  echo "$jobs"
}

build_panel() {
  local bin=panel-rs built name id action
  if grep -qa 'creating aio wings' "$stock"; then bin=panel-rs-aio; export WINGS_RELEASE=latest; fi
  : > "$BUILD/build.log"

  if [ ! -d "$BUILD/panel/.git" ]; then run_logged git init -q "$BUILD/panel"; fi
  cd "$BUILD/panel"
  run_logged git fetch -q --depth 1 "$PANEL_REPO" "$source_ref"
  built="$(git rev-parse FETCH_HEAD) $bin"

  # First the panel as it is. It brings the command that adds extensions, and it only has to be
  # built again for a new version of the panel.
  if [ "$(cat "$BUILD/built" 2>/dev/null)" != "$built" ] || [ ! -x "$BUILD/panel-cli" ]; then
    step 'Building the panel. The first time takes 10 to 40 minutes, the panel stays online.'
    # On its branch a nightly version shows its commit, like the installed one does.
    if [[ $source_ref == release-* ]]; then
      run_logged git checkout -q -f --detach FETCH_HEAD
    else
      run_logged git checkout -q -f -B main FETCH_HEAD
    fi
    run_logged git clean -qfd
    # Zeus leaves ignored files behind, and cargo stumbles over a folder with nothing else in it.
    run_logged git clean -qfdx backend-extensions frontend/extensions
    run_logged env -C frontend pnpm install --frozen-lockfile
    run_logged env -C frontend pnpm build:fast
    run_logged cargo build --profile heavy-release -p "$bin" --jobs "$(jobs_for_memory)"
    install -m 755 "target/heavy-release/$bin" "$BUILD/panel-cli"
    echo "$built" > "$BUILD/built"
  fi

  step 'Building Zeus'
  # The old ones go first, because two extensions cannot have the same addresses.
  for name in $OLD "${BEFORE[@]}" "${ALL[@]}"; do
    id="${ID[$name]:-$name}"
    if ! has "$name" && [ -f "backend-extensions/$id/Metadata.toml" ]; then
      run_logged panel "$BUILD/panel-cli" extensions remove "${id//_/.}"
    fi
  done
  for name in $parts; do
    action=add
    if [ -f "backend-extensions/${ID[$name]}/Metadata.toml" ]; then action=update; fi
    run_logged panel "$BUILD/panel-cli" extensions $action "$BUILD/archives/$(archive "$name")"
  done
  run_logged panel "$BUILD/panel-cli" extensions apply --bin "$bin" --skip-replace-binary
  if [ -x "$BUILD/panel-zeus" ]; then cp -p "$BUILD/panel-zeus" "$BUILD/panel-zeus.old"; fi
  install -m 755 "target/heavy-release/$bin" "$BUILD/panel-zeus.new"
  mv "$BUILD/panel-zeus.new" "$BUILD/panel-zeus"
  cd /
}

# The binary the panel was installed with stays where it is. Without the drop-in it is used again.
start_panel() {
  mkdir -p "${DROP_IN%/*}"
  printf '[Service]\nExecStart=\nExecStart=%s/panel-zeus\n' "$BUILD" > "$DROP_IN"
  systemctl daemon-reload
  systemctl restart "$UNIT"
  for _ in $(seq 60); do
    if curl -s -o /dev/null -m 3 "$address"; then return; fi
    sleep 1
  done
  if [ -x "$BUILD/panel-zeus.old" ]; then mv "$BUILD/panel-zeus.old" "$BUILD/panel-zeus"; else rm -f -- "${DROP_IN:?}"; fi
  systemctl daemon-reload
  systemctl restart "$UNIT"
  fail "the new panel does not answer, so the old one was started again. Look at: journalctl -u ${UNIT%.service}"
}

# Installs updates that somebody starts in the panel, and builds again after an update of the panel.
install_service() {
  cat > /etc/systemd/system/zeus-update.service <<UNIT_FILE
[Unit]
Description=Builds the panel with Zeus
After=network-online.target

[Service]
Type=oneshot
Nice=10
TimeoutStartSec=infinity
ExecStart=/bin/bash $BUILD/install.sh --service
UNIT_FILE
  cat > /etc/systemd/system/zeus-update.path <<UNIT_FILE
[Unit]
Description=Waits for updates of Zeus and the panel

[Path]
PathExists=$DATA/zeus/update
PathChanged=$stock

[Install]
WantedBy=multi-user.target
UNIT_FILE
  systemctl daemon-reload
  systemctl enable -q --now zeus-update.path
}

local_address() { # folder with the .env of the panel
  local port
  port="$(sed -n "s/^PORT=[\"']\{0,1\}\([0-9]*\).*/\1/p" "$1/.env" 2>/dev/null | tail -n1 || true)"
  echo "http://127.0.0.1:${port:-8000}"
}

# The service on the host needs this script as well.
save_installer() {
  if [ -n "$given" ] && [ -f "$given/install.sh" ]; then
    cp "$given/install.sh" "$BUILD/install.sh.new"
  else
    curl -fsSL "https://raw.githubusercontent.com/$REPO/main/install.sh" -o "$BUILD/install.sh.new" || fail 'the installer could not be saved'
  fi
  bash -n "$BUILD/install.sh.new" || fail 'the installer is damaged'
  mv "$BUILD/install.sh.new" "$BUILD/install.sh"
}

install_local() {
  address="$(local_address "$(systemctl show -p WorkingDirectory --value "$UNIT")")"

  if [ -n "$remove" ]; then
    parts=none
    setup_ai "$DATA" ''
    systemctl disable -q --now zeus-update.path 2>/dev/null || true
    rm -f -- "${DROP_IN:?}" /etc/systemd/system/zeus-update.path /etc/systemd/system/zeus-update.service
    systemctl daemon-reload
    systemctl restart "$UNIT"
    rm -rf -- /opt/zeus /var/lib/calagopus/zeus
    good 'Zeus was removed. The panel runs with the binary it was installed with.'
    return
  fi

  # Until 0.2 there was only one, and it was next to the folder.
  if [ -f "$BUILD/$(archive $OLD)" ]; then mkdir -p "$BUILD/archives"; mv "$BUILD/$(archive $OLD)" "$BUILD/archives/"; fi
  choose_parts "$(installed_parts "$BUILD/archives" "$DATA/zeus")"
  get_archives
  if [ ! -d "$BUILD/panel" ]; then
    echo '  Without Docker the panel has to be built on this host. The tools for it go into /opt/zeus and'
    echo '  need about 15 GB of disk space and 4 GB of memory.'
    ask 'Continue?' y || fail 'nothing was changed'
    if [ "$(free_gb /opt)" -lt 15 ]; then fail "only $(free_gb /opt) GB of disk space are free in /opt"; fi
    if [ "$(awk '/^(MemTotal|SwapTotal)/ { kb += $2 } END { print int(kb / 1000000) }' /proc/meminfo)" -lt 4 ]; then
      warn 'This host has less than 4 GB of memory, the build may fail. Adding swap helps.'
    fi
  fi
  mkdir -p "$BUILD/archives"
  need git
  choose_source
  status running building
  get_tools
  put_archives "$BUILD/archives"
  build_panel
  rm -f -- "$DATA/zeus/parts"
  setup_ai "$DATA" "$address"
  save_installer
  touch "$DATA/zeus/host"
  status running restarting
  start_panel
  install_service
  status 'done' restarting
}

# --- start ------------------------------------------------------------------

finish() {
  local code=$?
  if [ $code != 0 ] && [ -n "$reported" ]; then status failed building "${failure:-the build stopped unexpectedly}"; fi
  if [ -n "$work" ]; then rm -rf -- "${work:?}"; fi
}

main() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --parts) parts="${2:?--parts needs a list}"; parts="${parts//,/ }"; shift 2 ;;
      --files) given="$(realpath "${2:?--files needs a folder}")"; shift 2 ;;
      --yes | -y) yes=1; shift ;;
      --nightly) nightly=1; shift ;;
      --remove) remove=1; shift ;;
      --service) service=1 yes=1; shift ;; # used by zeus-update.service
      *) fail "unknown option $1" ;;
    esac
  done
  local name system containers
  for name in $parts; do [[ " ${ALL[*]} " == *" $name "* ]] || fail "unknown part $name, there are ${ALL[*]}"; done

  [ "$(id -u)" = 0 ] || fail 'run this as root (sudo)'
  system="$(. /etc/os-release 2>/dev/null && echo "${ID:-}")"
  [[ $system == ubuntu || $system == debian ]] || fail 'only Ubuntu and Debian are supported'
  [[ $(uname -m) == x86_64 || $(uname -m) == aarch64 ]] || fail 'the panel can only build extensions on x86_64 and ARM64'
  if [ -z "$yes" ] && ! { : < /dev/tty; } 2>/dev/null; then fail 'there is no terminal for the questions, add --yes'; fi

  trap finish EXIT
  work="$(mktemp -d)"
  cat <<LOGO
$B
       __
      / /
     / /__
    /__  /     Z E U S
      / /$N      ${D}for Calagopus$N$B
     /_/$N

LOGO

  mapfile -t containers < <(find_containers)
  stock="$(stock_binary)"
  if [ -n "$stock" ] && [ ! -x "$stock" ]; then stock=''; fi

  if [ -n "$service" ]; then
    containers=()
    # Somebody pressed the button, or else the panel itself was updated.
    if [ -e "$DATA/zeus/update" ]; then
      status running downloading
      rm -f -- "$DATA/zeus/update"
    else
      given="$BUILD/archives"
    fi
  fi
  if [ ${#containers[@]} -gt 1 ]; then fail 'more than one panel runs on this host, stop the others first'; fi
  if [ ${#containers[@]} = 1 ] && [ -n "$stock" ] && systemctl is-active -q "$UNIT"; then
    if ! ask 'There is a panel in Docker and one without. Use the one in Docker?' y; then containers=(); fi
  fi

  if [ ${#containers[@]} = 1 ]; then
    container="${containers[0]}"
    good "Found the panel in Docker ($(docker inspect -f '{{.Name}}' "$container" | tr -d /))"
  elif [ -n "$stock" ]; then
    good "Found the panel at $stock"
  else
    fail 'no running panel was found. Install it first: https://calagopus.com/docs/panel/installation'
  fi

  if [ -z "$remove" ]; then need curl unzip; fi
  if [ ${#containers[@]} = 1 ]; then install_container; else install_local; fi
  if [ -n "$remove" ]; then return; fi

  echo
  good "Zeus $version is installed."
  if has ai; then echo '  Connect the AI in the panel: Admin > AI > Connection'; fi
  echo '  New versions show up in the panel: Admin > Updates'
}

main "$@"
