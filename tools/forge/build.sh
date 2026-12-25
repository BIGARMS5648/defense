#!/usr/bin/env bash
# 캐릭터 전부 다시 굽기: tools/forge/build.sh [출력폴더]
set -e; cd "$(dirname "$0")"; O=${1:-/home/user/assets-src/bake}; mkdir -p "$O"
python3 -I pack_anim.py /home/user/assets-src/anim.npz > /dev/null
split(){ python3 -I - "$1" "$2" <<'PY'
import re, sys; f, k = sys.argv[1], int(sys.argv[2]); s = open(f).read(); n = re.findall(r"^@C\('(\w+)'", s, re.M) if 'cast' in f else re.findall(r"^b\('(\w+)'", s, re.M); print(','.join(n[k::4]))
PY
}
for k in 0 1 2 3; do (blender -b --disable-autoexec -P bake_human.py -- "$O" "$(split cast.py $k)"; blender -b --disable-autoexec -P bake_beast.py -- "$O" "$(split beasts.py $k)") > "$O/log$k.txt" 2>&1 & done; wait
grep -hE "Error|!!" "$O"/log?.txt || true; echo "$(cat "$O"/log?.txt | grep -cE 'BAKED|BEAST') models"
python3 -I pack.py "$O" ../../public/assets/models && python3 -I settle.py ../../public/assets/models/
