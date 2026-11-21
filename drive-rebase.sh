#!/usr/bin/env bash
# Drive the rebase to completion. Locale files are the only thing that keeps
# conflicting, and for them the rule is always the same: keep the upstream side
# (it has every key the newer base added) and make sure 星驿's two extra keys
# survive. Anything else that conflicts should stop the loop so it gets looked
# at by hand rather than guessed.
set -u
cd "$(dirname "$0")"

for round in $(seq 1 20); do
  if ! git status --short | grep -qE '^(UU|AA|DU|UD|AU|UA)'; then
    echo "[$round] no conflicts; continuing"
    if ! git -c core.editor=true rebase --continue >/dev/null 2>&1; then
      if git status | grep -q 'rebase in progress'; then
        echo "[$round] rebase continue failed, still in progress"
        git status --short | grep -E '^(UU|AA)' | head
        exit 1
      fi
      echo "[$round] rebase finished"
      break
    fi
    continue
  fi

  conflicts=$(git status --short | grep -E '^(UU|AA)' | awk '{print $2}')
  echo "[$round] conflicts:"
  echo "$conflicts" | sed 's/^/    /'

  # Anything outside the locale files needs a human decision.
  if echo "$conflicts" | grep -qv '^web/src/i18n/locales/'; then
    echo "[$round] non-locale conflict, stopping for manual resolution"
    exit 2
  fi

  python3 - <<'PY'
import json, pathlib
extra = {
 'Zoom': {'en':'Zoom','zh':'缩放','zh-TW':'縮放','fr':'Zoom','ja':'ズーム','ru':'Zoom','vi':'Zoom'},
 'preset.starpost': {'en':'Starpost','zh':'星驿','zh-TW':'星驛','fr':'Starpost','ja':'星駅 StarPost','ru':'Starpost','vi':'Starpost'},
}
for p in sorted(pathlib.Path('web/src/i18n/locales').glob('*.json')):
    raw = p.read_text(encoding='utf-8')
    if '<<<<<<<' not in raw:
        continue
    loc = p.stem
    out, mode = [], None
    for line in raw.splitlines(True):
        if line.startswith('<<<<<<<'): mode='head'; continue
        if line.startswith('=======') and mode=='head': mode='ours'; continue
        if line.startswith('>>>>>>>') and mode=='ours': mode=None; continue
        if mode=='ours': continue
        out.append(line)
    d = json.loads(''.join(out))
    for k, vals in extra.items():
        if loc in vals:
            d['translation'].setdefault(k, vals[loc])
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding='utf-8')
    print('   resolved', p.name, len(d['translation']))
PY

  git add -A
  if ! git -c core.editor=true rebase --continue >/dev/null 2>&1; then
    if ! git status | grep -q 'rebase in progress'; then
      echo "[$round] rebase finished"
      break
    fi
  fi
done

echo '--- final ---'
git log --oneline -3
git status --short | wc -l
