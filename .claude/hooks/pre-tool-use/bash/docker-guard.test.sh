#!/bin/bash
# Test for .claude/hooks/pre-tool-use/bash/docker-guard.sh (LLS-28). Feeds the hook the JSON Claude Code sends
# a PreToolUse hook and asserts on the decision it prints: deny, or nothing at all.
# Run: bash .claude/hooks/pre-tool-use/bash/docker-guard.test.sh
HOOKS="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HOOKS/../../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
fails=0

# run_hook <command>: the hook's stdout for a Bash tool call carrying that command
run_hook() { jq -n --arg c "$1" '{tool_name:"Bash",tool_input:{command:$c}}' | bash "$HOOKS/docker-guard.sh" 2>/dev/null; }

# expect <refused|allowed> <label> <the Bash command the agent would run>
expect() {
  local want=$1 label=$2 cmd=$3 out got status=0
  if [[ $label == "unknown shape"* ]]; then
    # an unknown shape case: the third word is the raw stdin, not a command. Refused is a deny
    # decision, or exit 2 (which Claude Code treats as a block); exit 0 with no decision is let through.
    out=$(printf '%s' "$cmd" | bash "$HOOKS/docker-guard.sh" 2>/dev/null) || status=$?
    if [ "$status" -eq 2 ]; then out='{"hookSpecificOutput":{"permissionDecision":"deny"}}'; fi
  else
    out=$(run_hook "$cmd")
  fi
  if [ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null)" = deny ]; then got=refused; else got=allowed; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
}

# unknown shape: stdin that is not JSON is refused, never let through
expect refused 'unknown shape: stdin that is not JSON' 'not json'

# the plain forms
expect refused 'docker system prune' 'docker system prune'
expect refused 'docker system prune -af' 'docker system prune -af --volumes'
expect refused 'docker volume rm' 'docker volume rm lelastslice_pgdata'
expect refused 'docker volume remove' 'docker volume remove lelastslice_pgdata'
expect refused 'docker volume prune' 'docker volume prune'
expect refused 'docker volume prune -f' 'docker volume prune -f'
expect refused 'docker image prune -a' 'docker image prune -a'
expect refused 'docker image prune --all' 'docker image prune --all'
expect refused 'docker image prune -af' 'docker image prune -af'
expect refused 'docker rm -f' 'docker rm -f lls-testdb'
expect refused 'docker rm --force' 'docker rm --force lls-testdb'
expect refused 'docker rm with -f after the name' 'docker rm lls-testdb -f'
expect refused 'docker rm -vf' 'docker rm -vf lls-testdb'
expect refused 'docker container rm -f' 'docker container rm -f lls-testdb'
expect refused 'docker compose down -v' 'docker compose down -v'
expect refused 'docker compose down --volumes' 'docker compose down --volumes'
expect refused 'docker compose down with other flags then -v' 'docker compose down --remove-orphans -v'
expect refused 'docker-compose down -v' 'docker-compose down -v'
expect refused 'docker compose with -f before down -v' 'docker compose -f deploy/compose.yml down -v'

# inside chains and wrappers
expect refused 'after &&' 'cd deploy && docker compose down -v'
expect refused 'after ;' 'echo hi; docker volume rm x'
expect refused 'after ||' 'false || docker system prune -f'
expect refused 'after a pipe' 'echo y | docker system prune'
expect refused 'after a newline' $'echo hi\ndocker volume prune'
expect refused 'after a background &' 'sleep 1 & docker rm -f x'
expect refused 'inside $( )' 'echo $(docker volume rm x)'
expect refused 'inside backticks' 'echo `docker volume rm x`'
expect refused 'inside $( ) in double quotes' 'echo "gone: $(docker volume rm x)"'
expect refused 'inside a subshell' '(docker rm -f x)'
expect refused 'leading env assignment' 'FOO=1 docker compose down -v'
expect refused 'env wrapper' 'env FOO=1 docker compose down -v'
expect refused 'command wrapper' 'command docker volume prune'
expect refused 'sudo wrapper' 'sudo docker system prune'
expect refused 'sudo -u wrapper' 'sudo -u root docker rm -f x'
expect refused 'a path to the binary' '/usr/local/bin/docker volume rm x'
expect refused 'global --context flag' 'docker --context colima-testdb volume rm x'
expect refused 'global -H flag' 'docker -H tcp://host:2375 system prune'
expect refused 'global --context=x flag' 'docker --context=x compose down -v'
expect refused 'quoted subcommand words' 'docker "volume" "rm" x'
expect refused 'bash -c wrapper' 'bash -c "docker compose down -v"'
expect refused 'sh -lc wrapper' "sh -lc 'docker system prune'"
expect refused 'timeout wrapper' 'timeout 120 docker compose down -v'
expect refused 'timeout with options' 'timeout -s KILL -k 5 120 docker volume rm x'
expect refused 'nice wrapper' 'nice docker compose down -v'
expect refused 'nice -n wrapper' 'nice -n 10 docker system prune -f'
expect refused 'nohup wrapper' 'nohup docker compose down -v'
expect refused 'time wrapper' 'time docker volume prune -f'
expect refused 'eval of a quoted command' 'eval "docker system prune -f"'
expect refused 'eval of bare words' 'eval docker volume rm x'
expect refused 'xargs -n 1 after a pipe' 'docker volume ls -q | xargs -n 1 docker volume rm'
expect refused 'xargs wrapper' 'xargs docker volume rm'
expect refused 'xargs -I wrapper' 'echo x | xargs -I {} docker rm -f {}'
expect refused 'compose down --volumes=true' 'docker compose down --volumes=true'
expect refused 'docker rm --force=true' 'docker rm --force=true x'
expect refused 'wrappers stacked' 'nohup nice -n 5 timeout 9 docker compose down -v'
expect refused 'for loop body' 'for v in a b; do docker volume rm $v; done'
expect refused 'function body without parentheses' 'function f { docker volume rm x; }; f'
expect refused 'coproc of the command' 'coproc docker volume rm x'
expect refused 'named coproc with a brace group' 'coproc w { docker volume rm x; }'
expect refused 'gtimeout wrapper' 'gtimeout 5 docker volume rm x'
expect allowed 'function that only lists volumes' 'function f { docker volume ls; }; f'
expect refused 'if body' 'if true; then docker volume rm x; fi'
expect refused 'if condition' 'if docker volume rm x; then echo y; fi'
expect refused 'while body' 'while x; do docker system prune -f; done'
expect refused 'else branch' 'if x; then echo a; else docker rm -f y; fi'
expect refused 'elif branch' 'if x; then echo a; elif y; then docker volume prune; fi'
expect refused 'brace group' '{ docker volume rm x; }'
expect refused 'negation' '! docker volume rm x'
expect refused 'case branch' 'case $1 in a) docker volume rm x ;; esac'
expect refused 'env by path' '/usr/bin/env docker volume rm x'
expect refused 'timeout by path' '/usr/bin/timeout 5 docker system prune'
expect refused 'xargs by path' 'ls | /usr/bin/xargs docker volume rm'
expect refused 'nice by path' '/usr/bin/nice -n 5 docker volume prune'
expect refused 'sudo by path' '/usr/bin/sudo docker volume rm x'

# safe commands
expect allowed 'docker ps' 'docker ps'
expect allowed 'docker ps -a' 'docker ps -a'
expect allowed 'docker compose up' 'docker compose up -d'
expect allowed 'docker compose down without -v' 'docker compose down'
expect allowed 'docker compose down --remove-orphans' 'docker compose down --remove-orphans'
expect allowed 'docker-compose down' 'docker-compose down'
expect allowed 'docker image ls' 'docker image ls'
expect allowed 'docker image prune without -a' 'docker image prune'
expect allowed 'docker rm without force' 'docker rm lls-testdb'
expect allowed 'docker volume ls' 'docker volume ls'
expect allowed 'docker --context x start' 'docker --context colima-testdb start lls-testdb'
expect allowed 'docker run with -v mount' 'docker run -v /a:/b img'
expect allowed 'docker logs -f' 'docker logs -f lls-testdb'
expect allowed 'echo quoting the words' 'echo "do not run docker system prune or docker compose down -v"'
expect allowed 'echo single quoted' "echo 'docker volume rm x; docker rm -f y'"
expect allowed 'grep for the words' 'grep -rn "docker volume rm" docs/'
expect allowed 'git commit message naming the words' 'git commit -m "refuse docker rm -f && docker system prune"'
expect allowed 'a command with no docker at all' 'ls -la'
expect allowed 'timeout around a safe command' 'timeout 120 docker compose up -d'
expect allowed 'nice -n around a safe command' 'nice -n 5 docker ps'
expect allowed 'xargs -n 1 around a safe command' 'docker ps -q | xargs -n 1 docker inspect'
expect allowed 'eval of a safe command' 'eval "docker ps"'
expect allowed 'compose down --volumes=false' 'docker compose down --volumes=false'
expect allowed 'docker rm --force=false' 'docker rm --force=false x'
expect allowed 'timeout around a non docker command' 'timeout 5 ls -la'
expect allowed 'for loop over safe docker' 'for c in a b; do docker logs $c; done'
expect allowed 'if with safe docker' 'if true; then docker ps; fi'
expect allowed 'brace group, safe' '{ docker ps; }'
expect allowed 'negated safe docker' '! docker ps'
expect allowed 'env by path, safe' '/usr/bin/env FOO=1 docker ps'
expect allowed 'xargs by path, safe' 'ls | /usr/bin/xargs echo'
expect allowed 'an empty command' ''

# the decision shape Claude Code reads, and the settings that register the hook
out=$(run_hook 'docker system prune')
[ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.hookEventName')" = PreToolUse ] && [ -n "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')" ] \
  && echo "ok    a denial names PreToolUse and gives a reason" || { echo "FAIL  a denial lacks hookEventName PreToolUse or a reason"; fails=$((fails + 1)); }
reg=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "Bash") | .hooks[] | select(.command == "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-use/bash/docker-guard.sh\"" and .timeout == 10) | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook, under pre-tool-use/bash, for Bash with timeout 10" || { echo "FAIL  settings.json does not register docker-guard.sh as a Bash PreToolUse hook with timeout 10"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
