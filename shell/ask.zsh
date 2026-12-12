# Lets `ask` change your terminal's folder ("Go there (cd)" option).
# Source this from ~/.zshrc.
ask() {
  local f d
  f=$(mktemp)
  ASK_CD_FILE="$f" command ask "$@"
  d=$(<"$f")
  rm -f "$f"
  [[ -n "$d" && -d "$d" ]] && cd "$d"
}
