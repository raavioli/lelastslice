#!/usr/bin/env bash
# Tests for deploy/compose.yaml: every published port is bound to loopback
# (127.0.0.1) only, so Mailpit and the web container are not reachable from
# the network (LLS-5.2). Needs mikefarah yq 4.53.3 or later
# (explode handles nested inline merges only from 4.53.3;
# --yaml-fix-merge-anchor-to-spec needs 4.47.1). Run: bash deploy/compose.test.sh
#
# Threat model: this guards against ACCIDENTAL exposure in files that go
# through PR review. It is not a defence against deliberately obscured YAML;
# PR review is for that. The file is exploded first (aliases and merge keys
# resolved), then it fails on:
#   - any port that is not "127.0.0.1:..." or a map with host_ip 127.0.0.1,
#     including a bare number and a ${VAR} host;
#   - network_mode naming host (any case) or holding an interpolation;
#   - a top level network named host or interpolated, plain or external; an
#     external network keyed host; driver macvlan, ipvlan or interpolated;
#   - a service extends, and a top level include (other files go unchecked).
# It also needs mail and web to publish at least one port, so an empty list
# cannot pass. Each rule has a negative control on a copy of a good fixture.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE="$ROOT/deploy/compose.yaml"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

# unbound <file>: print one JSON line per port that is not loopback only.
# Allowed: a string starting 127.0.0.1: or a map whose host_ip is 127.0.0.1.
# Anything else (no host, another host, a bare number) is reported.
unbound() {
  yq -o=json -I=0 '.services | to_entries | .[] | .key as $s | .value.ports[]?
    | select(
        ((tag == "!!str") and (test("^127\\.0\\.0\\.1:") | not))
        or ((tag == "!!map") and (.host_ip != "127.0.0.1"))
        or ((tag != "!!str") and (tag != "!!map")))
    | {"service": $s, "port": .}' "$1"
}

# explode_to <file> <out>: aliases and merge keys resolved, to spec (a local
# key wins over a merged one).
explode_to() { yq --yaml-fix-merge-anchor-to-spec=true 'explode(.)' "$1" >"$2"; }

# count_ports <file> <service>: how many ports the service publishes, after
# explode, so an aliased list counts.
count_ports() {
  local x n
  x=$(mktemp "${TMPDIR:-/tmp}/lls-compose-count.XXXXXX") || return 2
  explode_to "$1" "$x" && n=$(yq ".services.$2.ports | length" "$x")
  local rc=$?
  rm -f "$x"
  [ "$rc" = 0 ] && echo "$n"
}

# structural <file>: print one line per way a file escapes the port check:
# a service on the host network, a top level include, or a service extends.
structural() {
  # Any network_mode holding "host" in any case, or an interpolation, is
  # flagged; so is any top level network named host (or interpolated), plain
  # or external. Strict on purpose: a host network skips every port bind.
  yq '(.services | to_entries | .[] | select(.value.network_mode != null)
        | select((.value.network_mode | tostring) | test("(?i)host|\\$\\{")) | "network_mode escapes: " + .key),
      ((.networks // {}) | to_entries | .[]
        | select(((.value.name // "") | tostring | test("(?i)^host$|\\$\\{"))
              or ((.value.external | select(tag == "!!map") | .name // "") | tostring | test("(?i)^host$|\\$\\{")))
        | "network escapes: " + .key),
      ((.networks // {}) | to_entries | .[]
        | select((((.value.external // false) != false) and (.key | test("(?i)^host$")))
              or ((.value.driver // "") | tostring | test("(?i)^(macvlan|ipvlan)$|\\$\\{")))
        | "network escapes: " + .key),
      (.services | to_entries | .[] | select(.value | has("extends")) | "extends: " + .key)' "$1" || return 2
  # Checked in the shell: yq prints a constant after select even on no match.
  [ "$(yq '.include' "$1")" = null ] || echo include
}

# check <file>: 0 when every port is loopback only and nothing escapes the
# check; prints the offenders. The file is exploded first, so aliases and
# merge keys are resolved before any rule reads it.
check() {
  local out s x
  x=$(mktemp "${TMPDIR:-/tmp}/lls-compose-exploded.XXXXXX") || return 2
  if ! explode_to "$1" "$x"; then rm -f "$x"; return 2; fi
  out=$(unbound "$x") || { rm -f "$x"; return 2; }
  s=$(structural "$x") || { rm -f "$x"; return 2; }
  rm -f "$x"
  if [ -n "$out$s" ]; then printf '%s\n%s\n' "$out" "$s"; return 1; fi
  return 0
}

# report_check <label> <file>: print ok or FAIL for a check result. A yq
# failure (code 2) says so, instead of blaming the ports.
report_check() {
  local out code
  out=$(check "$2"); code=$?
  case "$code" in
    0) ok "$1" ;;
    2) fail "yq failed on $2" ;;
    *) fail "$2 has ports open beyond loopback or an escape (code $code): $out" ;;
  esac
}
report_check 'every published port in compose.yaml is bound to 127.0.0.1' "$COMPOSE"

# port_gate <file> <service>: 0 and "publishes N port(s)" when the service
# publishes at least one port; 1 and "publishes no port" when it does not.
port_gate() {
  local n
  n=$(count_ports "$1" "$2") || { echo "yq failed on $1"; return 2; }
  if [ "${n:-0}" -ge 1 ] 2>/dev/null; then echo "$2 publishes $n port(s), so an empty list cannot pass"; return 0; fi
  echo "$2 publishes no port: '$n'"; return 1
}
for svc in mail web; do
  out=$(port_gate "$COMPOSE" "$svc"); code=$?
  if [ "$code" = 0 ]; then ok "$out"; else fail "$out"; fi
done

# Negative controls, on copies of a known good fixture.
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-compose-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
cat >"$TMP/good.yaml" <<'YAML'
services:
  mail:
    ports:
      - "127.0.0.1:8025:8025"
  web:
    ports:
      - target: 80
        published: 8081
        host_ip: 127.0.0.1
YAML

out=$(check "$TMP/good.yaml"); code=$?
if [ "$code" = 0 ]; then ok 'control: the good fixture passes'; else fail "good fixture rejected (code $code): $out"; fi

# control <name> <needle> <mutator...>: copy the good fixture, run the mutator
# on the copy (it gets the copy's path last), assert the copy changed, then
# assert the checker fails and names the needle.
control() {
  local name="$1" needle="$2"; shift 2
  local f="$TMP/control.yaml"
  cp "$TMP/good.yaml" "$f"
  "$@" "$f"
  if cmp -s "$TMP/good.yaml" "$f"; then fail "control edit ($name) did not change the copy"; return; fi
  local out code
  out=$(check "$f"); code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"$needle"* ]]; then ok "control: $name is caught"; else fail "$name not caught (code $code): $out"; fi
}
# swap <from> <to> <file>: replace a fixed string, in place.
swap() { local t; t=$(mktemp "$TMP/swap.XXXXXX"); awk -v a="$1" -v b="$2" '{ i = index($0, a); if (i) $0 = substr($0, 1, i - 1) b substr($0, i + length(a)); print }' "$3" >"$t" && mv "$t" "$3"; }
# before <line> <text> <file>: add text (\n allowed) before the line that equals <line>.
before() { local t; t=$(mktemp "$TMP/before.XXXXXX"); awk -v m="$1" -v ins="$2" '$0 == m { print ins } { print }' "$3" >"$t" && mv "$t" "$3"; }
# append <text> <file>: add text (\n allowed) at the end.
append() { local t; t=$(mktemp "$TMP/append.XXXXXX"); awk -v ins="$1" '{ print } END { print ins }' "$2" >"$t" && mv "$t" "$2"; }
# after <line> <text> <file>: add text (\n allowed) after the line that equals <line>.
after() { local t; t=$(mktemp "$TMP/after.XXXXXX"); awk -v m="$1" -v ins="$2" '{ print } $0 == m { print ins }' "$3" >"$t" && mv "$t" "$3"; }

mut_merge_after_local() {
  swap '"127.0.0.1:8025:8025"' '"8025:8025"' "$1"
  before 'services:' 'x-b: &b {ports: ["127.0.0.1:8025:8025"]}' "$1"
  after '      - "8025:8025"' '    <<: *b' "$1"
}
control 'a local port list kept over a later merged loopback list (spec merge)' 8025 mut_merge_after_local

# Positive control: mail's ports written as an alias to a loopback list pass,
# and count as one port, not zero.
cat >"$TMP/alias.yaml" <<'YAML'
x-p: &p ["127.0.0.1:8025:8025"]
services:
  mail:
    ports: *p
  web:
    ports:
      - "127.0.0.1:8081:80"
YAML
out=$(check "$TMP/alias.yaml"); code=$?
n=$(count_ports "$TMP/alias.yaml" mail)
if [ "$code" = 0 ] && [ "$n" = 1 ]; then ok 'control: an aliased loopback ports list passes and counts as 1 port'; else fail "aliased ports (code $code, count '$n'): $out"; fi

control 'a port whose host only starts with 127' 12700 swap '"127.0.0.1:8025:8025"' '"12700:8025"'

cat >"$TMP/noports.yaml" <<'YAML'
services:
  mail:
    image: m
  web:
    ports:
      - "127.0.0.1:8081:80"
YAML
out=$(port_gate "$TMP/noports.yaml" mail); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"publishes no port"* ]]; then ok 'control: a mail service with no ports fails the gate'; else fail "no ports not caught (code $code): $out"; fi
printf 'services: [\n' >"$TMP/broken.yaml"
out=$(check "$TMP/broken.yaml" 2>/dev/null); code=$?
if [ "$code" = 2 ]; then ok 'control: a file yq cannot read is code 2, reported as a yq failure'; else fail "broken yaml gave code $code: $out"; fi
out=$(report_check x "$TMP/broken.yaml" 2>/dev/null)
if [[ "$out" == "FAIL  yq failed on "* ]]; then ok 'control: a yq failure prints "yq failed", not a ports message'; else fail "yq failure message: $out"; fi

control 'a short form port with no host' 8025 swap '"127.0.0.1:8025:8025"' '"8025:8025"'
control 'a bare number port' 8025 swap '"127.0.0.1:8025:8025"' '8025'
control 'a port on 0.0.0.0' 0.0.0.0 swap '127.0.0.1:8025:8025' '0.0.0.0:8025:8025'
control 'a port on [::]' '[::]' swap '127.0.0.1:8025:8025' '[::]:8025:8025'
control 'a port whose host is a variable' 'HOST' swap '"127.0.0.1:8025:8025"' '"${HOST:-0.0.0.0}:8025:8025"'
control 'a long form port with no host_ip' 8081 sed -i.bak '/host_ip:/d'
control 'a long form port on 0.0.0.0' 8081 swap 'host_ip: 127.0.0.1' 'host_ip: 0.0.0.0'
control 'network_mode host' 'network_mode escapes: mail' after '  mail:' '    network_mode: host'
control 'a network_mode with interpolation' 'network_mode escapes: mail' after '  mail:' '    network_mode: ${MODE:-bridge}'
control 'network_mode HOST in capitals' 'network_mode escapes: mail' after '  mail:' '    network_mode: HOST'
control 'network_mode "host" quoted' 'network_mode escapes: mail' after '  mail:' '    network_mode: "host"'
control 'a network named host' 'network escapes: hostnet' append 'networks:\n  hostnet:\n    name: host'
control 'an external network named host' 'network escapes: hostnet' append 'networks:\n  hostnet:\n    external: true\n    name: host'
control 'a network name with interpolation' 'network escapes: hostnet' append 'networks:\n  hostnet:\n    name: ${NET}'
control 'a legacy external network named host' 'network escapes: hostnet' append 'networks:\n  hostnet:\n    external:\n      name: host'
mut_alias_mode() { before 'services:' 'x-n: &n host' "$1"; after '  mail:' '    network_mode: *n' "$1"; }
mut_alias_name() { append 'x-n: &n host\nnetworks:\n  hostnet:\n    name: *n' "$1"; }
mut_merge_extends() { before 'services:' 'x-e: &e\n  extends:\n    file: other.yaml\n    service: web' "$1"; after '  web:' '    <<: *e' "$1"; }
mut_merge_services() { before 'services:' 'x-s: &s\n  evil:\n    network_mode: host' "$1"; after 'services:' '  <<: *s' "$1"; }
control 'an alias in network_mode' 'network_mode escapes: mail' mut_alias_mode
control 'an alias in a network name' 'network escapes: hostnet' mut_alias_name
control 'extends arriving through a merge key' 'extends: web' mut_merge_extends
control 'a service arriving through a merge key under services' 'network_mode escapes: evil' mut_merge_services
control 'an external network keyed host with no name' 'network escapes: host' append 'networks:\n  host:\n    external: true'
control 'an external network keyed Host in capitals' 'network escapes: Host' append 'networks:\n  Host:\n    external: true'
control 'a macvlan network' 'network escapes: lan' append 'networks:\n  lan:\n    driver: macvlan'
control 'an ipvlan network' 'network escapes: lan' append 'networks:\n  lan:\n    driver: ipvlan'
control 'a network driver with interpolation' 'network escapes: lan' append 'networks:\n  lan:\n    driver: ${DRV}'
control 'network_mode in a nested inline merge' 'network_mode escapes: mail' after '  mail:' '    <<: {<<: {network_mode: host}}'
control 'a service extends' 'extends: web' after '  web:' '    extends:\n      file: other.yaml\n      service: web'
control 'a top level include' include before 'services:' 'include:\n  - other.yaml'

# LLS-99: the server reads episode video from MEDIA_DIR. Compose sets it to the
# absolute /media and mounts the repository's gitignored media folder there
# read only, and the image sets the same path, so the server never relies on
# its working folder.
media_env=$(yq '.services.server.environment.MEDIA_DIR' "$COMPOSE")
if [ "$media_env" = /media ]; then ok 'compose gives the server MEDIA_DIR=/media'; else fail "compose server MEDIA_DIR is '$media_env', not /media"; fi
media_vol=$(yq '[.services.server.volumes[]? | select(. == "../media:/media:ro")] | length' "$COMPOSE")
if [ "$media_vol" = 1 ]; then ok 'compose mounts ../media at /media read only for the server'; else fail "compose server has no ../media:/media:ro volume ($media_vol)"; fi
if grep -Eq '^(ENV[[:space:]]+)?[[:space:]]*MEDIA_DIR=/media([[:space:]]|\\|$)' "$ROOT/deploy/server.Dockerfile"; then ok 'the server image sets MEDIA_DIR=/media'; else fail 'deploy/server.Dockerfile sets no MEDIA_DIR=/media'; fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
