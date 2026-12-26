#!/bin/sh
# Pasang plugin Claude Code di sesi cloud, dikunci ke commit yang sudah dibaca (docs/alat-claude.md).
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
d="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
# Tanpa penanda ini Ponytail menyuruh sesi memasang statusline.
mkdir -p "$d" && touch "$d/.ponytail-statusline-nudged"

# Satu gagal tidak menghalangi yang lain; kegagalan diberitahukan ke sesi.
gagal=""
pasang() {
  # Batas per perintah agar pesan gagal sempat terkirim sebelum batas hook (300 dtk).
  timeout 70 claude plugin marketplace add "$1" --scope user >&2 && timeout 70 claude plugin install "$2" --scope user >&2 || gagal="$gagal $2"
}
pasang DietrichGebert/ponytail@4b36f09c2754e7663f93afe1ee8b79b684e59356 ponytail@ponytail # v5.4.0
pasang google/elephant-goldfish-model@95a088f4348798a1e0053d026d27d9b4b81ec613 egm@egm   # v0.2.0

pesan=""
[ -z "$gagal" ] || pesan=",\"additionalContext\":\"Plugin gagal dipasang:$gagal. Beri tahu pemilik.\""
printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","reloadSkills":true%s}}\n' "$pesan"
