# Harici skill kaynakları (skills.sh, 2026-11-30)
Seçim ölçütü: Gen Agent Trust Hub + Socket + Snyk üçü de **Pass**, yüksek kurulum, mevcut skill'lerle çakışmıyor. İçerikler elle incelendi (ağ çağrısı / gizli talimat yok).

| Skill | Kaynak | Commit | Kurulum |
|---|---|---|---|
| writing-for-agents | mattpocock/skills | adadb05629fd2a12717e1db6b4aa698116b6c3c9 | 617K |

Hook: `.claude/hooks/block-dangerous-git.sh` aktif; normal push serbest, force push / reset --hard / clean -f / branch -D / checkout . / restore . engelli.

Kaldırılanlar (2026-12-02): caveman (CLAUDE.md kısalık kuralıyla aynı), git-guardrails-claude-code (yalnız kurulum talimatı; hook kurulu ve çalışıyor), web-design-guidelines (accessibility-engineering + frontend-ui-engineering ile çakışıyor).
