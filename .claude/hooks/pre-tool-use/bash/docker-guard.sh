#!/bin/bash
# docker-guard: a Claude Code PreToolUse hook for the Bash tool that refuses destructive docker
# commands: docker system prune, docker volume rm and prune, docker image prune -a or --all,
# docker rm -f or --force (also docker container rm), and docker compose down -v or --volumes
# (also docker-compose). docker compose down -v would delete the local Postgres volume (LLS-28).
# It reads the hook JSON on stdin and takes .tool_input.command. The command is cut into simple
# commands at && ; || | & newlines, $( ), backticks and parentheses, quotes are removed, and each
# simple command is read past env assignments, env/command/sudo/nohup/time/timeout/nice/xargs
# wrappers with their own options, bash -c and eval (their string is scanned again), and
# docker global flags such as --context and -H. Shell keywords before a command (then, do, else,
# elif, if, while, until, { and !, function with its name, coproc with an optional name) are skipped, and a wrapper given by path, as in /usr/bin/env, is
# matched by its name. Text that only sits in quotes, as in
# echo "docker volume rm x", is an argument and not a command, so it passes.
# Known limits: this guard catches the forms an agent writes, not a determined bypass. It does not
# read a command piped into a shell (echo "docker volume rm x" | sh), exec -a, env -C or -P, or
# bash -c given after --, and a variable or alias that expands to docker is not resolved.
# Armed by .claude/settings.json (PreToolUse, matcher Bash); it sits under pre-tool-use/bash because hooks are
# grouped in folders by event, then by matcher group. Test: bash .claude/hooks/pre-tool-use/bash/docker-guard.test.sh
command -v jq >/dev/null || { echo "docker-guard: jq is required and was not found" >&2; exit 2; }
cmd=$(jq -r '.tool_input.command // empty') || exit 2
SP=$'\x01'   # stands for a space inside one quoted or escaped word

# split <command string>: one simple command per line, words by whitespace, quotes removed
split() {
  local s=$1 out="" c n i=0 mode
  local -a stack=(top)
  while [ "$i" -lt "${#s}" ]; do
    c=${s:i:1}; n=${s:i+1:1}; mode=${stack[${#stack[@]}-1]}
    case $mode in
      sq)
        if [ "$c" = "'" ]; then unset 'stack[${#stack[@]}-1]'
        elif [[ $c == [[:space:]] ]]; then out+=$SP
        else out+=$c; fi ;;
      dq)
        if [ "$c" = '"' ]; then unset 'stack[${#stack[@]}-1]'
        elif [ "$c" = '\' ]; then i=$((i + 1)); [[ $n == [[:space:]] ]] && out+=$SP || out+=$n
        elif [ "$c" = '$' ] && [ "$n" = '(' ]; then stack+=(cmd); out+=$'\n'; i=$((i + 1))
        elif [ "$c" = '`' ]; then stack+=(bt); out+=$'\n'
        elif [[ $c == [[:space:]] ]]; then out+=$SP
        else out+=$c; fi ;;
      *)
        if [ "$c" = "'" ]; then stack+=(sq)
        elif [ "$c" = '"' ]; then stack+=(dq)
        elif [ "$c" = '\' ]; then i=$((i + 1)); if [ "$n" = $'\n' ]; then :; elif [[ $n == [[:space:]] ]]; then out+=$SP; else out+=$n; fi
        elif [ "$c" = '$' ] && [ "$n" = '(' ]; then stack+=(cmd); out+=$'\n'; i=$((i + 1))
        elif [ "$c" = '`' ]; then
          if [ "$mode" = bt ]; then unset 'stack[${#stack[@]}-1]'; else stack+=(bt); fi
          out+=$'\n'
        elif [ "$c" = '(' ]; then stack+=(cmd); out+=$'\n'
        elif [ "$c" = ')' ]; then [ "$mode" = cmd ] && unset 'stack[${#stack[@]}-1]'; out+=$'\n'
        elif [ "$c" = ';' ] || [ "$c" = '&' ] || [ "$c" = '|' ]; then out+=$'\n'
        else out+=$c; fi ;;
    esac
    i=$((i + 1))
  done
  printf '%s\n' "$out"
}

reason=""
deny() { [ -n "$reason" ] || reason="docker-guard: refused, $1. Ask the founder to run it, or use a non destructive form."; }
has_flag() {  # <long flag> <short letter> <words...>: is it among the words, alone or in a short cluster
  local long=$1 short=$2 w; shift 2
  for w in "$@"; do
    [ "$w" = "$long" ] && return 0
    if [[ $w == "$long"=* ]]; then case ${w#*=} in false|0|no|off) ;; *) return 0 ;; esac; fi
    [[ $w =~ ^-[a-zA-Z]+$ && $w == *"$short"* ]] && return 0
  done
  return 1
}

# check <words of one simple command>
check() {
  local -a w=("$@")
  local x
  # leading env assignments and wrappers, with their own options
  while [ "${#w[@]}" -gt 0 ]; do
    x=${w[0]}
    # a shell keyword in front of a command is skipped, so the command is read
    case $x in then | do | else | elif | if | while | until | '{' | '!' | '(') w=("${w[@]:1}"); continue ;; esac
    # function NAME { ...: the name is not a command; coproc [NAME] { ...: neither is NAME
    if [ "$x" = function ]; then w=("${w[@]:2}"); continue; fi
    if [ "$x" = coproc ]; then
      if [ "${#w[@]}" -ge 3 ] && [ "${w[2]}" = '{' ]; then w=("${w[@]:2}"); else w=("${w[@]:1}"); fi
      continue
    fi
    # a wrapper given by path is matched by its name
    [[ $x == *=* ]] || x=${x##*/}
    if [[ $x =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then w=("${w[@]:1}")
    elif [[ $x == env || $x == command || $x == sudo || $x == doas || $x == nohup || $x == exec || $x == time || $x == builtin ]]; then
      w=("${w[@]:1}")
      while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
        if [[ $x == sudo && ${w[0]} =~ ^-[ughpCDRT]$ ]] || [[ $x == env && ${w[0]} == -u ]]; then w=("${w[@]:2}"); else w=("${w[@]:1}"); fi
      done
    elif [[ $x == xargs ]]; then   # options, some taking a separate argument, then the command
      w=("${w[@]:1}")
      while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
        case ${w[0]} in
          -n|-I|-L|-P|-s|-d|-E|-a|-J|-R|-S|--max-args|--max-procs|--max-lines|--max-chars|--delimiter|--arg-file|--eof|--process-slot-var) w=("${w[@]:2}") ;;
          *) w=("${w[@]:1}") ;;
        esac
      done
    elif [[ $x == timeout || $x == gtimeout ]]; then   # options, then the duration, then the command
      w=("${w[@]:1}")
      while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
        case ${w[0]} in
          -s|-k|--signal|--kill-after) w=("${w[@]:2}") ;;
          *) w=("${w[@]:1}") ;;
        esac
      done
      w=("${w[@]:1}")
    elif [[ $x == nice ]]; then   # -n N, --adjustment N, or -N
      w=("${w[@]:1}")
      while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
        case ${w[0]} in
          -n|--adjustment) w=("${w[@]:2}") ;;
          *) w=("${w[@]:1}") ;;
        esac
      done
    elif [[ $x == eval ]]; then   # its arguments are joined into one command line of its own
      local joined="${w[*]:1}"
      scan "${joined//$SP/ }"
      return 0
    else break; fi
  done
  [ "${#w[@]}" -gt 0 ] || return 0
  local base=${w[0]##*/}
  case $base in
    bash|sh|zsh|dash|ksh)  # a script passed to -c is a command line of its own
      local i
      for ((i = 1; i < ${#w[@]}; i++)); do
        if [[ ${w[i]} =~ ^-[a-zA-Z]*c[a-zA-Z]*$ && -n ${w[i+1]:-} ]]; then scan "${w[i+1]//$SP/ }"; break; fi
      done
      return 0 ;;
    docker|docker-compose) ;;
    *) return 0 ;;
  esac
  local compose=no
  [ "$base" = docker-compose ] && compose=yes
  w=("${w[@]:1}")
  while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do   # docker global flags
    case ${w[0]} in
      --context|-c|-H|--host|-l|--log-level|--config|--tlscacert|--tlscert|--tlskey) w=("${w[@]:2}") ;;
      *) w=("${w[@]:1}") ;;
    esac
  done
  if [ "$compose" = no ] && [ "${w[0]:-}" = compose ]; then compose=yes; w=("${w[@]:1}"); fi
  if [ "$compose" = yes ]; then
    while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do  # compose flags before the verb
      case ${w[0]} in
        -f|--file|-p|--project-name|--profile|--project-directory|--env-file|--ansi|--parallel|--progress) w=("${w[@]:2}") ;;
        *) w=("${w[@]:1}") ;;
      esac
    done
    if [ "${w[0]:-}" = down ] && has_flag --volumes v "${w[@]:1}"; then deny "docker compose down with -v deletes the named volumes, such as the Postgres data"; fi
    return 0
  fi
  local sub=${w[0]:-} sub2=${w[1]:-}
  case $sub in
    system) [ "$sub2" = prune ] && deny "docker system prune deletes unused containers, networks and images" ;;
    volume) [[ $sub2 == rm || $sub2 == remove || $sub2 == prune ]] && deny "docker volume $sub2 deletes volume data" ;;
    image) [ "$sub2" = prune ] && has_flag --all a "${w[@]:2}" && deny "docker image prune -a deletes every unused image" ;;
    rm) has_flag --force f "${w[@]:1}" && deny "docker rm -f force removes containers" ;;
    container) [[ $sub2 == rm || $sub2 == remove ]] && has_flag --force f "${w[@]:2}" && deny "docker container rm -f force removes containers" ;;
  esac
  return 0
}

# scan <command string>: check every simple command in it
scan() {
  local line
  local -a words
  while IFS= read -r line; do
    read -r -a words <<<"$line"
    [ "${#words[@]}" -gt 0 ] && check "${words[@]}"
  done < <(split "$1")
}

scan "$cmd"
if [ -n "$reason" ]; then
  jq -n --arg r "$reason" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
fi
exit 0
