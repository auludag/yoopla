#!/bin/zsh
# Kullanım: ./scripts/ui_audit.sh [skin-id]
# Ekran görüntüsü almadan 14 alt sayfa, sekme, popover ve modalda WCAG kontrast,
# en-boy oranı (basıklık) ve donanım deck kontrolü yapar.
set -euo pipefail
SKIN="${1:-analog-deck}"
OUT="/tmp/ytm_subpage_audit.json"
rm -f "$OUT"
open "yoopla://audit?sub=${SKIN}"
for _ in {1..40}; do
  if [[ -s "$OUT" ]]; then break; fi
  sleep 0.5
done
if [[ ! -s "$OUT" ]]; then
  echo "HATA: Denetim raporu oluşmadı (uygulama açık mı?)."
  exit 1
fi
python3 - "$OUT" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
print(f"Skin: {d['skin']} | Ekran: {d['screensChecked']} | Kontrast Hatası: {d['totalContrastIssues']} | Basıklık Hatası: {d['totalAspectIssues']} | Donanım Deck: {'OK' if d['allHwMounted'] else 'EKSİK'}")
for r in d["results"]:
    ci = r.get("contrastIssueCount", 0)
    ai = r.get("aspectIssueCount", 0)
    hw = r.get("hwMounted", True)
    flag = "PASS" if (ci == 0 and ai == 0 and hw) else "WARN"
    print(f"  [{flag}] {r['screen']:<24} contrast={ci} aspect={ai} hw={'OK' if hw else 'NO'}")
    for x in r.get("contrastIssues", []):
        print(f"         ↳ CONTRAST {x['cr']}x | {x['cls']} | \"{x['text']}\" | fg={x['fg']} bg={x['bg']}")
    for x in r.get("aspectIssues", []):
        print(f"         ↳ ASPECT   {x['ratio']} ({x['w']}x{x['h']}) | {x['cls']}")
PY
