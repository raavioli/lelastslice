#!/usr/bin/env bash
# The smoke test of a deployed Le Last Slice (LLS-74.1). Run:
#   bash deploy/smoke.sh URL [HEALTH_URL]
#   bash deploy/smoke.sh --plan URL [HEALTH_URL]   (print the six addresses, fetch nothing)
# URL is where learners reach the web front end, such as http://127.0.0.1:8081.
# It exits 0 only when all five checks pass, and runs all five, naming each
# failure:
#   campus page       GET URL/ answers 200
#   catalogue         GET URL/api/catalogue answers 200 with JSON that lists the
#                     courses essential-maths and math-101 (exact slugs)
#   cheat sheet       GET URL/course/mathematics/math-101/vectors/handout
#                     answers 200 (nginx answers any client route with the
#                     shell, so alone this proves little), and GET
#                     URL/api/courses/math-101/episodes/vectors answers 200 JSON
#                     that holds a handout (the call the page makes)
#   video             the episode API of that same episode (math-101/vectors)
#                     declares a video entry (.lecture.video), HEAD on
#                     URL/api/courses/math-101/episodes/vectors/video answers 200
#                     with Content-Type video/mp4, and a GET with
#                     Range: bytes=0-1023 answers 206 (the page seeks with it;
#                     docs/specs/episode-pages.md, "Episode video, served with
#                     seeking"). The catalogue does not list episodes, so the
#                     episode is the one the cheat sheet check already reads.
#   server health     GET HEALTH_URL answers 200 with the body ok. The server's
#                     /healthz (server/src/lib.rs) is not under /api, so the web
#                     container's nginx does not proxy it; HEALTH_URL defaults to
#                     port 8080 of URL's host, where compose publishes the server
#                     on loopback.
# Exit 0 passes, 1 names each failed check, 2 is a usage error.
# Tests, against a stub server: deploy/smoke.test.sh.
set -u
plan=no
if [ "${1:-}" = "--plan" ]; then plan=yes; shift; fi
if [ "$#" -lt 1 ] || [ "$#" -gt 2 ] || [ -z "$1" ]; then
  echo "usage: smoke.sh [--plan] URL [HEALTH_URL]" >&2
  exit 2
fi
base=${1%/}
if [ -n "${2:-}" ]; then
  health=$2
else
  health=$(printf '%s' "$base" | sed -E 's#^(https?://[^/:]+)(:[0-9]+)?(/.*)?$#\1:8080/healthz#')
fi
handout=/course/mathematics/math-101/vectors/handout
# The call the cheat sheet page makes (apps/web/src/episode/api.ts). nginx answers
# every client route, the page included, with the index.html shell, so the page
# address alone proves nothing; the API behind it must hold the handout.
episode_api=/api/courses/math-101/episodes/vectors
video_api=$episode_api/video
ok_body="ok"
want_courses=("essential-maths" "math-101")

if [ "$plan" = yes ]; then
  printf '%s\n' "$base/" "$base/api/catalogue" "$base$handout" "$base$episode_api" "$base$video_api" "$health"
  exit 0
fi

bad=0
passed=0
pass() { echo "smoke: ok   $1"; passed=$((passed + 1)); }
flunk() { echo "smoke: FAIL $1" >&2; bad=$((bad + 1)); }

body=$(mktemp "${TMPDIR:-/tmp}/lls-smoke.XXXXXX") || exit 2
trap 'rm -f "$body"' EXIT

# get <url>: the status code in $status, the body in $body ("000" on no answer).
get() {
  status=$(curl -sS --max-time 10 -o "$body" -w '%{http_code}' "$1" 2>/dev/null) || status=000
}

# status_check <label> <url> <want>
status_check() {
  get "$2"
  if [ "$status" = "$3" ]; then pass "$1 ($2 answered $status)"; else flunk "$1: $2 answered $status, not $3"; fi
}

status_check "campus page" "$base/" 200

get "$base/api/catalogue"
if [ "$status" != 200 ]; then
  flunk "catalogue: $base/api/catalogue answered $status, not 200"
else
  missing=0
  for s in "${want_courses[@]}"; do
    if ! jq -e --arg s "$s" 'any(.schools[]?.courses[]?; .slug == $s)' "$body" >/dev/null 2>&1; then
      flunk "catalogue: $s is not listed (or the answer is not the catalogue JSON)"
      missing=1
    fi
  done
  [ "$missing" = 0 ] && pass "catalogue (lists ${want_courses[*]})"
fi

status_check "cheat sheet" "$base$handout" 200

get "$base$episode_api"
if [ "$status" != 200 ]; then
  flunk "cheat sheet: $base$episode_api answered $status, not 200"
elif ! jq -e '.handout | type == "object"' "$body" >/dev/null 2>&1; then
  flunk "cheat sheet: $base$episode_api is not episode JSON with a handout"
else
  pass "cheat sheet content ($episode_api holds a handout)"
fi
# The same answer says whether the lecture declares a video; read before the
# next fetch overwrites the body.
has_video=no
if [ "$status" = 200 ] && jq -e '.lecture.video | type == "object"' "$body" >/dev/null 2>&1; then has_video=yes; fi

# video: the entry is declared, a HEAD answers 200 as video/mp4, a one span Range
# answers 206.
if [ "$has_video" != yes ]; then
  flunk "video: $base$episode_api declares no video entry (or could not be read), so there is nothing to check"
else
  vhead=$(curl -sS -I --max-time 10 -o /dev/null -w '%{http_code} %{content_type}' "$base$video_api" 2>/dev/null) || vhead="000 "
  vstatus=${vhead%% *}
  vtype=${vhead#* }
  vtype=${vtype%%;*}
  vrange=$(curl -sS --max-time 10 -H 'Range: bytes=0-1023' -o /dev/null -w '%{http_code}' "$base$video_api" 2>/dev/null) || vrange=000
  if [ "$vstatus" != 200 ]; then
    flunk "video: HEAD $base$video_api answered $vstatus, not 200"
  elif [ "$vtype" != video/mp4 ]; then
    flunk "video: $base$video_api answered with Content-Type ${vtype:-none}, not Content-Type video/mp4"
  elif [ "$vrange" != 206 ]; then
    flunk "video: GET $base$video_api with Range: bytes=0-1023 answered $vrange, not 206"
  else
    pass "video ($video_api answers 200 video/mp4 and 206 to a Range)"
  fi
fi

get "$health"
if [ "$status" = 200 ] && [ "$(cat "$body")" = "$ok_body" ]; then
  pass "server health ($health answered 200 $ok_body)"
else
  flunk "server health: $health answered $status with body '$(head -c 80 "$body")', not 200 $ok_body"
fi

if [ "$bad" = 0 ]; then echo "smoke: all 5 checks passed"; exit 0; fi
echo "smoke: $bad check(s) failed" >&2
exit 1
