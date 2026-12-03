# Harici skill kaynakları (skills.sh, 2026-11-30)
Seçim ölçütü: Gen Agent Trust Hub + Socket + Snyk üçü de **Pass**, yüksek kurulum, mevcut skill'lerle çakışmıyor. İçerikler elle incelendi (ağ çağrısı / gizli talimat yok).

| Skill | Kaynak | Commit | Kurulum |
|---|---|---|---|
| git-guardrails-claude-code | mattpocock/skills | adadb05629fd2a12717e1db6b4aa698116b6c3c9 | 597K |
| writing-for-agents | mattpocock/skills | adadb05629fd2a12717e1db6b4aa698116b6c3c9 | 617K |
| caveman | juliusbrussee/caveman | 41d4d9afb04a62a4ced3285326998b44895493b1 | 658K |
| web-design-guidelines | vercel-labs/agent-skills | 5a37a6329fbad3666c3207392a6a7c0110e92efb | 926K |

Hook: `.claude/hooks/block-dangerous-git.sh` aktif; normal push serbest, force push / reset --hard / clean -f / branch -D / checkout . / restore . engelli.
