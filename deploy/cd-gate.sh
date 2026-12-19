#!/usr/bin/env bash
# The gate of .github/workflows/cd.yml (LLS-74.1, decision-34, decision-41):
# decides whether a commit may be published as server and web images. Run:
#   bash deploy/cd-gate.sh SHA
# It refuses, and so publishes nothing, unless
#   (a) SHA is a full 40 character lower case hex commit id;
#   (b) that commit exists here and is an ancestor of origin/main, after a
#       fetch of origin main, in a clone that is not shallow;
#   (c) a run of the ci.yml workflow whose head sha equals SHA concluded
#       success. Decision-41: CI runs on pull request heads, so a merge
#       commit has such a run only when someone dispatches ci.yml on main at
#       it (docs/deploy.md says so).
# gh reads the runs with GH_TOKEN (GITHUB_TOKEN in the workflow, with
# actions: read); GH_REPO names the repository when the clone has no remote
# that gh can resolve.
# Exit 0 passes, 1 refuses with the reason, 2 is a usage error.
# Tests, with stubbed git and gh: deploy/cd-gate.test.sh.
set -u
if [ "$#" != 1 ]; then
  echo "usage: cd-gate.sh SHA   (a full 40 hex commit id)" >&2
  exit 2
fi
sha=$1
refuse() { echo "cd-gate: refused: $*" >&2; exit 1; }

# (a) The shape first, so a hostile string never reaches git or gh.
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || refuse "'$sha' is not a full 40 hex commit sha"

# (b) On main. The fetch brings origin/main up to date; a shallow clone cannot
# answer an ancestor question soundly, so it is refused.
git fetch --quiet origin main || refuse "could not fetch origin main"
shallow=$(git rev-parse --is-shallow-repository) || refuse "could not tell whether this clone is shallow"
[ "$shallow" = true ] && refuse "this clone is shallow; fetch the full history first"
git rev-parse --verify --quiet "$sha^{commit}" >/dev/null || refuse "$sha is not a commit here"
if ! git merge-base --is-ancestor "$sha" origin/main; then
  refuse "$sha is not on main (not an ancestor of origin/main)"
fi

# (c) A green hosted CI run on exactly that commit.
runs=$(gh run list --workflow ci.yml --commit "$sha" --limit 100 --json databaseId,headSha,conclusion,status) \
  || refuse "could not read the ci.yml runs for $sha"
n=$(printf '%s' "$runs" | jq --arg sha "$sha" '[.[] | select(.headSha == $sha and .conclusion == "success")] | length') \
  || refuse "could not read the ci.yml runs for $sha: not JSON"
if ! [ "$n" -gt 0 ]; then
  refuse "no successful ci.yml run on $sha; dispatch ci.yml on main at that commit and wait for green"
fi
echo "cd-gate: $sha may be published: on main, with $n successful ci.yml run(s)"
