# index.html から、オープニングで使う地図・発電所・ボスの描画コードをぬき出して lib.js をつくる
import sys
s = open(sys.argv[1] if len(sys.argv) > 1 else '../../index.html', encoding='utf-8').read()
def lit(name):
    i = s.index('const ' + name + '='); k = s.index('=', i) + 1; d = 0
    for j in range(k, len(s)):
        if s[j] in '{[': d += 1
        elif s[j] in '}]':
            d -= 1
            if d == 0: return 'const ' + name + '=' + s[k:j + 1] + ';'
def fn(sig):
    i = s.index(sig); k = s.index('{', i); d = 0
    for j in range(k, len(s)):
        if s[j] == '{': d += 1
        elif s[j] == '}':
            d -= 1
            if d == 0: return s[i:j + 1]
a = s.index('const TAU=Math.PI*2'); b = s.index('\n', s.index('const tri=', a))
out = [s[a:b], s[s.index('const PRJ='):s.index('\n', s.index('const PRJ='))]]
out += [lit(n) for n in ('PREFD', 'PREFS', 'CITY', 'PLANTS', 'BOSS')] + [fn('function drawBoss(c,W,H,t,b,st){')]
open('lib.js', 'w', encoding='utf-8').write('\n'.join(out) + '\nwindow.LIB={PRJ,PREFD,PREFS,CITY,PLANTS,BOSS,drawBoss,dot,frac,clamp,tri};\n')
print('lib.js ok')
