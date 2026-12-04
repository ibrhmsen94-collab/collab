#!/usr/bin/env bash
# Haftalık sistem denetimi: GitHub dalları/PR'lar, Actions, sızmış anahtar, npm açıkları, testler.
# Kullanım: bash araclar/haftalik-denetim.sh > projeler/sistem-denetimi/YYYY-MM-DD.md
set -u
cd "$(git rev-parse --show-toplevel)"
R="${GITHUB_REPO:-ibrhmsen94-collab/collab}"
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*' 2>/dev/null

echo "# Sistem denetimi $(date +%F)"
echo; echo "## Açık PR'lar"
gh api "repos/$R/pulls?state=open&per_page=100" --jq '.[]|"- #\(.number) \(.title) (\(.created_at[:10]))"' 2>&1

echo; echo "## Dallar (main'e göre)"
for b in $(git branch -r | grep -v -e HEAD -e 'origin/main$'); do
  a=$(git rev-list --count origin/main.."$b"); m=$(git rev-list --count "$b"..origin/main)
  [ "$a" = 0 ] && t="birleşmiş → silinebilir" || t="$a yeni commit"
  echo "- ${b#origin/}: $t, $m geride, son $(git log -1 --format=%cs "$b")"
done

echo; echo "## GitHub Actions (son 10)"
gh api "repos/$R/actions/runs?per_page=10" --jq '.workflow_runs[]|"- \(.created_at[:16]) \(.name) [\(.event)] \(.conclusion // .status)"' 2>&1
id=$(gh api "repos/$R/actions/runs?per_page=1" --jq '.workflow_runs[0].id' 2>/dev/null)
if [ -n "$id" ]; then
  t=$(mktemp); gh api "repos/$R/actions/runs/$id/logs" > "$t" 2>/dev/null
  n=$(unzip -p "$t" 2>/dev/null | grep -c 'kimlik bilgisi yok'); rm -f "$t"
  [ "${n:-0}" -gt 0 ] && echo "- ⚠️ Son çalışmada $n platform 'kimlik bilgisi yok' ile atlandı: video YÜKLENMİYOR."
fi

echo; echo "## Sızmış anahtar taraması (tüm dallar + geçmiş)"
P='(sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|xox[bpa]-[A-Za-z0-9-]{20,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|EAA[A-Za-z0-9]{50,}|ya29\.[A-Za-z0-9_-]{30,})'
h=$(git log --all -G "$P" --format='%h %cs %s' -- . ':!*package-lock.json' 2>/dev/null)
f=$(git log --all --name-only --format= | grep -iE '(^|/)\.env($|\.)|client_secret|token\.json|\.keystore$|\.jks$|\.pem$|\.p12$' | grep -v example | sort -u)
[ -z "$h$f" ] && echo "- Temiz" || { echo "- ⚠️ Şüpheli:"; echo "$h$f" | sed 's/^/  - /'; }

echo; echo "## npm açıkları (üretim bağımlılıkları)"
for l in $(git ls-files '*package-lock.json'); do
  d=$(dirname "$l")
  v=$(cd "$d" && timeout 90 npm audit --package-lock-only --omit=dev --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const m=JSON.parse(s).metadata.vulnerabilities;console.log(`kritik ${m.critical}, yüksek ${m.high}, orta ${m.moderate}`)}catch{console.log("okunamadı")}})')
  echo "- $d: $v"
done

echo; echo "## Kuyruk"
sed '/<!--/,/-->/d' projeler/KUYRUK.md | grep -E '^## |Durum:' | paste - - | sed 's/^## /- /;s/\t- Durum:/ →/'
