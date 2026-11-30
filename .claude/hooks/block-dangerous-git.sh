#!/bin/bash
# git-guardrails-claude-code (mattpocock/skills) - ofis kuralına uyarlandı:
# normal `git push` serbest (kalıcı izin), yıkıcı komutlar engelli.
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // empty')

DANGEROUS_PATTERNS=(
  "git push.*(--force([^-]|$)| -f( |$))"
  "git push.*--mirror"
  "git push.*--delete"
  "git reset --hard"
  "git clean -[a-zA-Z]*f"
  "git branch -D"
  "git checkout \.( |$)"
  "git checkout -- \."
  "git restore \.( |$)"
  "git filter-branch"
  "git rebase -i"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -qE "$pattern"; then
    echo "BLOCKED: '$COMMAND' matches dangerous pattern '$pattern'. The user has prevented you from doing this." >&2
    exit 2
  fi
done
exit 0
