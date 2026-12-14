#!/bin/bash
# lane-guard: a Claude Code PreToolUse hook for the Bash tool that asks before git worktree add
# when the lane cap (eight linked worktrees besides the main checkout) or the lane folder name rule
# would be broken. It reads the hook JSON on stdin and takes .tool_input.command and cwd.
# Lane names: lls-<ticket>-<description>, learning-log-<8 hex>, or board-<id>-<word>.
# It answers ask, never deny. Armed by .claude/settings.json (PreToolUse, matcher Bash).
# Test: bash .claude/hooks/pre-tool-use/bash/lane-guard.test.sh
# A git worktree add whose folder name or repository it cannot work out gets ask with "unknown shape: ...".
# Fail open: with no jq, or input jq cannot read, warn and let the call through. A guard that exits 2
# here would block every Bash call.
command -v jq >/dev/null || { echo "lane-guard: warning, jq was not found, so this call is not checked" >&2; exit 0; }  # // rule: fail-open-without-jq
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty') || { echo "lane-guard: warning, the hook input could not be read, so this call is not checked" >&2; exit 0; }
proj=${CLAUDE_PROJECT_DIR:-$(printf '%s' "$input" | jq -r 'if (.cwd | type) == "string" and (.cwd | length) > 0 then .cwd else empty end')}
SP=$'\x01'
reason=""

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

lane_name_ok() { # <folder basename>
  local n=$1
  [[ $n =~ ^lls-[0-9]+(-[0-9]+)*-[a-z0-9]+(-[a-z0-9]+)*$ ]] && return 0  # // rule: lane-name-lls
  [[ $n =~ ^learning-log-[0-9a-fA-F]{8}$ ]] && return 0  # // rule: lane-name-learning-log
  [[ $n =~ ^board-[^-]+-[a-z0-9]+(-[a-z0-9]+)*$ ]] && return 0  # // rule: lane-name-board
  return 1
}

count_linked() { # <repo top> | --git-dir <dir>
  local n=0 p
  local -a g=(-C "$1")
  [ "$1" = --git-dir ] && g=(--git-dir "$2")
  while IFS= read -r p; do
    case "$p" in *.git) continue ;; esac
    n=$((n + 1))
  done < <(git "${g[@]}" worktree list --porcelain 2>/dev/null | awk '/^worktree /{print $2}')
  [ "$n" -gt 0 ] || return 1
  printf "%s" "$((n - 1))"
}

ask() { [ -n "$reason" ] || reason="lane-guard: ask, $1"; }

added_keys=""  # one line per add already seen in this command, keyed by repository

worktree_add_path() {
  local -a w=("$@")
  local cdir="" gdir="" wtree="" top="" path="" base="" linked="" key pending
  [ "${#w[@]}" -gt 0 ] || return 0
  [ "${w[0]##*/}" = git ] || return 0
  w=("${w[@]:1}")
  # git's global options, with their arguments: -C dir, -c k=v, --git-dir, --work-tree, and the = forms.
  while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do  # // rule: git-global-options-take-arguments
    case ${w[0]} in
      -C) cdir=${w[1]:-}; w=("${w[@]:2}") ;;
      -c) w=("${w[@]:2}") ;;
      --git-dir) gdir=${w[1]:-}; w=("${w[@]:2}") ;;
      --git-dir=*) gdir=${w[0]#--git-dir=}; w=("${w[@]:1}") ;;
      --work-tree) wtree=${w[1]:-}; w=("${w[@]:2}") ;;
      --work-tree=*) wtree=${w[0]#--work-tree=}; w=("${w[@]:1}") ;;
      *) w=("${w[@]:1}") ;;
    esac
  done
  [ "${w[0]:-}" = worktree ] || return 0
  w=("${w[@]:1}")
  [ "${w[0]:-}" = add ] || return 0
  w=("${w[@]:1}")
  while [ "${#w[@]}" -gt 0 ]; do
    case ${w[0]} in
      -b|--branch|-B) w=("${w[@]:2}"); continue ;;
      --reason) w=("${w[@]:2}"); continue ;;
      --detach|--checkout|--lock|-f|--force) w=("${w[@]:1}"); continue ;;
      -*) w=("${w[@]:1}"); continue ;;
      *) break ;;
    esac
  done
  [ "${#w[@]}" -gt 0 ] || { ask "unknown shape: git worktree add with no folder path I can read"; return 0; }  # // rule: unknown-shape-asks
  path=${w[0]//${SP}/ }
  while [ "${#path}" -gt 1 ] && [ "${path: -1}" = / ]; do path=${path%/}; done  # // rule: trailing-slash-name
  base=${path##*/}
  [ -n "$cdir" ] || cdir=$wtree
  if [ -n "$cdir" ] && [ "${cdir:0:1}" != / ] && [ -n "$proj" ]; then cdir="$proj/$cdir"; fi
  if [ -n "$gdir" ] && [ "${gdir:0:1}" != / ] && [ -n "$proj" ]; then gdir="$proj/$gdir"; fi
  if [ -n "$gdir" ]; then
    key="gd:$gdir"
  else
    if [ -n "$cdir" ]; then top=$(git -C "$cdir" rev-parse --show-toplevel 2>/dev/null) || top=""; fi
    if [ -z "$top" ] && [ -n "$proj" ]; then top=$(git -C "$proj" rev-parse --show-toplevel 2>/dev/null) || top=""; fi
    [ -n "$top" ] || { ask "unknown shape: git worktree add where no repository can be found to count its lanes"; return 0; }
    key="top:$top"
  fi
  if ! lane_name_ok "$base"; then
    ask "the lane folder name '$base' does not match lls-<ticket>-<description>, learning-log-<8 hex>, or board-<id>-<word>"
    return 0
  fi
  if [ -n "$gdir" ]; then linked=$(count_linked --git-dir "$gdir") || { ask "unknown shape: git worktree add where the lanes of $gdir cannot be counted"; return 0; }
  else linked=$(count_linked "$top") || { ask "unknown shape: git worktree add where the lanes of $top cannot be counted"; return 0; }; fi
  pending=$(printf '%s' "$added_keys" | grep -cxF -- "$key" || true)
  added_keys+="$key"$'\n'
  linked=$((linked + pending))  # // rule: adds-in-one-command-count-together
  if [ "$linked" -ge 8 ]; then  # // rule: lane-cap-eight
    ask "this add would create a ninth linked worktree (the cap is eight besides the main checkout; counted $linked now)"
  fi
}

check() {
  local -a w=("$@")
  local x
  while [ "${#w[@]}" -gt 0 ]; do
    x=${w[0]}
    case $x in then | do | else | elif | if | while | until | '{' | '!' | '(') w=("${w[@]:1}"); continue ;; esac
    if [ "$x" = function ]; then w=("${w[@]:2}"); continue; fi
    [[ $x == *=* ]] || x=${x##*/}
    if [[ $x =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then w=("${w[@]:1}"); continue; fi
    case $x in
      timeout)  # timeout [-s SIG] [-k DUR] [--opt=v] DURATION command
        w=("${w[@]:1}")
        while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
          case ${w[0]} in -s|-k|--signal|--kill-after) w=("${w[@]:2}") ;; *) w=("${w[@]:1}") ;; esac
        done
        w=("${w[@]:1}"); continue ;;  # // rule: skip-timeout-duration
      nice)  # nice [-n N | -N | --adjustment=N] command
        w=("${w[@]:1}")
        while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
          case ${w[0]} in -n|--adjustment) w=("${w[@]:2}") ;; *) w=("${w[@]:1}") ;; esac
        done
        continue ;;  # // rule: skip-nice-argument
      env)  # env [-i] [-u NAME] [NAME=VALUE...] command
        w=("${w[@]:1}")
        while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
          case ${w[0]} in -u|--unset) w=("${w[@]:2}") ;; *) w=("${w[@]:1}") ;; esac
        done
        continue ;;  # // rule: skip-env-unset-name
      exec)  # exec [-cl] [-a name] command
        w=("${w[@]:1}")
        while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do
          case ${w[0]} in -a) w=("${w[@]:2}") ;; *) w=("${w[@]:1}") ;; esac
        done
        continue ;;  # // rule: skip-exec
      time|command|sudo|nohup)
        w=("${w[@]:1}")
        while [ "${#w[@]}" -gt 0 ] && [[ ${w[0]} == -* ]]; do w=("${w[@]:1}"); done
        continue ;;  # // rule: skip-time-and-command
    esac
    break
  done
  [ "${#w[@]}" -gt 0 ] || return 0
  case ${w[0]##*/} in
    bash|sh|zsh|dash|ksh)
      local i
      for ((i = 1; i < ${#w[@]}; i++)); do
        if [[ ${w[i]} =~ ^-[a-zA-Z]*c[a-zA-Z]*$ && -n ${w[i+1]:-} ]]; then scan "${w[i+1]//${SP}/ }"; break; fi
      done
      return 0 ;;
  esac
  worktree_add_path "${w[@]}"
}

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
  jq -n --arg r "$reason" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"ask",permissionDecisionReason:$r}}'  # // rule: never-deny
fi
exit 0