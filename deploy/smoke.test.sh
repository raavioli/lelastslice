#!/usr/bin/env bash
# Tests for deploy/smoke.sh (LLS-74.1) against a local stub server: one case
# that passes and one for each way the smoke can fail, each with the failing
# check named in the output. Needs python3, curl and jq.
# Run: bash deploy/smoke.test.sh
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SMOKE="$ROOT/deploy/smoke.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-smoke-test.XXXXXX")
pids=()
cleanup() {
  [ "${#pids[@]}" = 0 ] || kill "${pids[@]}" 2>/dev/null
  rm -rf "$TMP"
}
trap cleanup EXIT

# The stub: serves what a healthy deploy serves, minus whatever the MODES
# argument (comma separated) breaks. It prints its port on its first line.
cat >"$TMP/stub.py" <<'PY'
import json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

modes = set(sys.argv[1].split(","))
HANDOUT = "/course/mathematics/math-101/vectors/handout"
VIDEO = "/api/courses/math-101/episodes/vectors/video"

def catalogue():
    courses = [{"slug": "essential-maths"}, {"slug": "math-101"}]
    if "no-math-101" in modes:
        courses = [{"slug": "essential-maths"}]
    if "no-essential" in modes:
        courses = [{"slug": "math-101"}]
    if "decoy" in modes:
        courses = [{"slug": "essential-maths-x"}, {"slug": "xmath-101"}]
    if "empty" in modes:
        return {"schools": []}
    return {"schools": [{"slug": "mathematics", "courses": courses}]}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def send(self, code, body, ctype="text/html"):
        data = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def video(self, head):
        # What the real server does (docs/specs/episode-pages.md, "Episode video,
        # served with seeking"): the MP4 with Accept-Ranges, a span answered 206.
        if "video-404" in modes:
            return self.send(404, json.dumps({"error": "video"}), "application/json")
        rng = self.headers.get("Range")
        code = 206 if rng and "video-no-range" not in modes else 200
        ctype = "text/html" if "video-type" in modes else "video/mp4"
        data = b"\0" * (1024 if code == 206 else 4096)
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if not head:
            self.wfile.write(data)
    def do_HEAD(self):
        if self.path == VIDEO:
            return self.video(True)
        self.send(404, "no")
    def do_GET(self):
        p = self.path
        if p == VIDEO:
            return self.video(False)
        if p == "/":
            return self.send(500 if "campus" in modes else 200, "<html>campus</html>")
        if p == "/api/catalogue":
            if "cat-500" in modes:
                return self.send(500, "no")
            if "cat-json" in modes:
                return self.send(200, "not json", "application/json")
            return self.send(200, json.dumps(catalogue()), "application/json")
        if p == "/api/courses/math-101/episodes/vectors":
            if "handout" in modes:
                return self.send(404, "no")
            if "handout-html" in modes:
                return self.send(200, "<html>shell</html>", "text/html")
            if "handout-empty" in modes:
                return self.send(200, json.dumps({"lecture": {"video": {"file": "math-101/vectors.mp4"}}}), "application/json")
            lecture = {} if "no-video-entry" in modes else {"video": {"file": "math-101/vectors.mp4"}}
            return self.send(200, json.dumps({"lecture": lecture, "handout": {"blocks": []}}), "application/json")
        if p.startswith("/api/"):
            return self.send(404, "no")
        if p == HANDOUT or p.startswith("/course/"):
            # Real nginx answers every client route with the index.html shell.
            return self.send(404 if "page" in modes else 200, "<html>shell</html>")
        if p == "/healthz":
            if "health" in modes:
                return self.send(503, "down")
            if "health-body" in modes:
                return self.send(200, "<html>a proxy error page</html>")
            return self.send(200, "ok", "text/plain")
        self.send(404, "no")

srv = HTTPServer(("127.0.0.1", 0), H)
print(srv.server_address[1], flush=True)
srv.serve_forever()
PY

# start <modes>: start a stub, print its port.
start() {
  local f
  f=$(mktemp "$TMP/port.XXXXXX")
  python3 -I "$TMP/stub.py" "$1" >"$f" 2>/dev/null </dev/null &
  pids+=("$!")
  local i
  for _ in $(seq 1 50); do [ -s "$f" ] && break; sleep 0.1; done
  cat "$f"
}

# expect <label> <modes> <want code> <text the output must hold>
expect() {
  local port out code
  port=$(start "$2")
  [ -n "$port" ] || { fail "$1: the stub did not start"; return; }
  out=$(bash "$SMOKE" "http://127.0.0.1:$port" "http://127.0.0.1:$port/healthz" 2>&1); code=$?
  if [ "$code" = "$3" ] && { [[ "$out" == *"$4"* ]] || grep -qE -- "$4" <<<"$out"; }; then ok "$1"; else fail "$1: code $code (want $3): $out"; fi
}

expect 'a healthy deploy passes all five checks' none 0 'smoke: all 5 checks passed'
expect 'a campus page that answers 500 fails' campus 1 'FAIL campus page'
expect 'a catalogue that answers 500 fails' cat-500 1 'FAIL catalogue'
expect 'a catalogue that is not JSON fails' cat-json 1 'FAIL catalogue'
expect 'a catalogue without math-101 fails' no-math-101 1 'FAIL catalogue: math-101 is not listed'
expect 'a catalogue without essential-maths fails' no-essential 1 'FAIL catalogue: essential-maths is not listed'
expect 'a catalogue with only look alike slugs fails' decoy 1 'FAIL catalogue'
expect 'an empty catalogue fails' empty 1 'FAIL catalogue'
expect 'a cheat sheet page address that answers 404 fails' page 1 'FAIL cheat sheet'
expect 'an episode API that answers 404 fails even though the page shell answers 200' handout 1 'FAIL cheat sheet: .*episodes/vectors'
expect 'an episode API that answers 200 with HTML fails' handout-html 1 'FAIL cheat sheet'
expect 'an episode API with no handout fails' handout-empty 1 'FAIL cheat sheet'
expect 'an episode with no video entry fails, since there is nothing to serve' no-video-entry 1 'FAIL video: .*declares no video'
expect 'a video that answers 404 fails' video-404 1 'FAIL video: HEAD .*answered 404'
expect 'a video served with another content type fails' video-type 1 'FAIL video: .*Content-Type video/mp4'
expect 'a video that ignores Range (answers 200, not 206) fails' video-no-range 1 'FAIL video: .*Range'
expect 'a health endpoint that answers 503 fails' health 1 'FAIL server health'
expect 'a health endpoint that answers 200 with another body fails' health-body 1 'FAIL server health'
expect 'two failures are both reported' campus,health 1 'FAIL server health'

# Nothing listening: every check fails, and the exit is 1, not a hang.
out=$(bash "$SMOKE" http://127.0.0.1:1 http://127.0.0.1:1/healthz 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *'FAIL campus page'* ]]; then ok 'a dead address fails the campus check'; else fail "dead address: code $code: $out"; fi

# Usage and the default health address.
out=$(bash "$SMOKE" 2>&1); code=$?
if [ "$code" = 2 ] && [[ "$out" == *usage:* ]]; then ok 'no URL is a usage error'; else fail "no URL: code $code: $out"; fi
out=$(bash "$SMOKE" --plan http://127.0.0.1:8081 2>&1); code=$?
if [ "$code" = 0 ] && [[ "$out" == *'http://127.0.0.1:8080/healthz'* ]]; then ok 'the health address defaults to port 8080 of the same host'; else fail "default health address: code $code: $out"; fi
out=$(bash "$SMOKE" --plan http://127.0.0.1:8081/ http://x:9/h 2>&1)
if [[ "$out" == *'http://127.0.0.1:8081/api/catalogue'* && "$out" == *'http://x:9/h'* ]]; then ok 'a trailing slash is dropped and a given health address is kept'; else fail "plan: $out"; fi

# The plan prints six addresses, one per line, the video one among them, and the
# header says six (review pass 3 L4).
out=$(bash "$SMOKE" --plan http://127.0.0.1:8081 http://127.0.0.1:8080/healthz 2>&1)
if [ "$(printf '%s\n' "$out" | wc -l | tr -d ' ')" = 6 ] && [[ "$out" == *'http://127.0.0.1:8081/api/courses/math-101/episodes/vectors/video'* ]]; then ok 'the plan prints six addresses, the video one among them'; else fail "plan lines: $out"; fi
if sed -n '1,/^set -u/p' "$SMOKE" | grep -q 'print the six addresses'; then ok 'the header says the plan prints six addresses'; else fail 'the header does not say six addresses'; fi
# Controls: a plan that drops the video address, and a header that says five.
sed 's/ "\$base\$video_api"//' "$SMOKE" >"$TMP/plan5.sh"
out=$(bash "$TMP/plan5.sh" --plan http://127.0.0.1:8081 http://127.0.0.1:8080/healthz 2>&1)
if cmp -s "$SMOKE" "$TMP/plan5.sh"; then fail 'control edit (plan video) did not change the copy'
elif [ "$(printf '%s\n' "$out" | wc -l | tr -d ' ')" = 6 ]; then fail 'control: a plan without the video address still counts six'; else ok 'control: a plan without the video address does not count six'; fi
sed 's/print the six addresses/print the five addresses/' "$SMOKE" >"$TMP/hdr5.sh"
if cmp -s "$SMOKE" "$TMP/hdr5.sh"; then fail 'control edit (header six) did not change the copy'
elif sed -n '1,/^set -u/p' "$TMP/hdr5.sh" | grep -q 'print the six addresses'; then fail 'control: a header that says five still passes'; else ok 'control: a header that says five fails the check'; fi

# Negative controls: break one rule on a copy; its case must now pass.
mutant() { # <name> <sed expression> <modes>
  local m="$TMP/mutant.sh" port out code
  sed -E "$2" "$SMOKE" >"$m"
  if cmp -s "$SMOKE" "$m"; then fail "control edit ($1) did not change the copy"; return; fi
  port=$(start "$3")
  out=$(bash "$m" "http://127.0.0.1:$port" "http://127.0.0.1:$port/healthz" 2>&1); code=$?
  if [ "$code" = 0 ]; then ok "control: breaking the $1 rule lets its case through, so its test catches it"; else fail "control $1 still refused: $out"; fi
}
mutant 'campus 200' 's/campus page" "\$base\/" 200/campus page" "$base\/" 500/' campus
mutant 'math-101 listed' 's/"math-101"/"essential-maths"/' no-math-101
mutant 'cheat sheet page 200' 's/"cheat sheet" "\$base\$handout" 200/"cheat sheet" "$base$handout" 404/' page
mutant 'handout in the episode API' 's/\.handout \| type == "object"/true/' handout-empty
mutant 'health body ok' 's/ && \[ "\$\(cat "\$body"\)" = "\$ok_body" \]//' health-body
mutant 'video served' 's/\[ "\$vstatus" != 200 \]/false/;s/\[ "\$vtype" != video\/mp4 \]/false/;s/\[ "\$vrange" != 206 \]/false/' video-404
mutant 'video content type' 's/\[ "\$vtype" != video\/mp4 \]/false/' video-type
mutant 'video ranges' 's/= 206 \]/= 200 ]/' video-no-range
mutant 'video entry declared' 's/\.lecture\.video \| type == "object"/true/' no-video-entry
mutant 'exact slug match' 's/\.slug == \$s/(.slug | contains($s))/' decoy

if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$SMOKE" 2>&1); then ok 'shellcheck passes on smoke.sh'; else fail "shellcheck fails on smoke.sh: $sc_out"; fi
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
