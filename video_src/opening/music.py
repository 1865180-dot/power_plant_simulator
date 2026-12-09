# エナジークエスト オープニング曲（オリジナル）：チップチューン風、46秒、120BPM
import numpy as np, wave
SR = 44100; DUR = 46.0; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rs = np.random.default_rng(3)
def mf(m): return 440.0 * 2 ** ((m - 69) / 12)
NM = {'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
def M(n):  # 'C#5' -> midi
    import re; a, o = re.match(r'([A-G][#b]?)(-?\d)', n).groups(); return 12 * (int(o) + 1) + NM[a]
def lp(x, fc):
    if fc is None: return x
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); z = 0.0
    for i in range(len(x)): z = (1 - a) * x[i] + a * z; y[i] = z
    return y
def env(n, a, d, s, r_n):
    e = np.ones(n + r_n)
    na = max(1, int(a * SR)); nd = max(1, int(d * SR))
    e[:na] = np.linspace(0, 1, na)[:min(na, n + r_n)] if na <= n + r_n else np.linspace(0, 1, n + r_n)
    if na + nd < n: e[na:na + nd] = np.linspace(1, s, nd); e[na + nd:n] = s
    else: e[na:n] = s
    lv = e[n - 1] if n > 0 else s
    e[n:] = np.linspace(lv, 0, r_n) if r_n > 0 else 0
    return e
def add(t0, sig, vol, pan=0.0):
    i0 = int(t0 * SR); i1 = min(N, i0 + len(sig)); sig = sig[:i1 - i0] * vol
    L[i0:i1] += sig * np.sqrt(0.5 * (1 - pan)); R[i0:i1] += sig * np.sqrt(0.5 * (1 + pan))
V = {  # duty, a, d, s, r, vol, pan, lowpass, vibrato
 'lead':  (0.25, 0.008, 0.09, 0.78, 0.10, 0.17, 0.0, 5200, True),
 'lead2': (0.50, 0.008, 0.09, 0.70, 0.10, 0.06, -0.2, 3000, True),
 'harm':  (0.50, 0.005, 0.08, 0.45, 0.06, 0.06, -0.35, 3500, False),
 'pad':   (0.50, 0.35, 0.2, 0.9, 0.35, 0.045, 0.3, 2200, False),
 'arp':   (0.125, 0.003, 0.12, 0.25, 0.05, 0.06, 0.4, 4500, False),
}
def note(t0, dur, m, v='lead', vel=1.0):
    duty, a, d, s, r, vol, pan, fc, vib = V[v]
    n = int(dur * SR); rn = int(r * SR); tt = np.arange(n + rn) / SR
    f = mf(m if isinstance(m, (int, float)) else M(m)) * np.ones(n + rn)
    if vib: f *= 1 + 0.004 * np.sin(2 * np.pi * 5.5 * tt) * np.clip((tt - 0.18) / 0.2, 0, 1)
    ph = np.cumsum(f / SR) % 1.0
    w = np.where(ph < duty, 1.0, -1.0) - (2 * duty - 1)
    sig = lp(w * env(n, a, d, s, rn), fc)
    add(t0, sig, vol * vel, pan)
def tri(t0, dur, m, vol=0.22, a=0.004, rel=0.05, s=0.9):
    n = int(dur * SR); rn = int(rel * SR); f = mf(m if isinstance(m, (int, float)) else M(m))
    ph = (np.arange(n + rn) * f / SR) % 1.0; w = 4 * np.abs(ph - 0.5) - 1
    add(t0, w * env(n, a, 0.05, s, rn), vol)
def kick(t0, vol=0.5):
    n = int(0.28 * SR); tt = np.arange(n) / SR; f = 45 + 110 * np.exp(-tt * 28)
    add(t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 11), vol)
def snare(t0, vol=0.2, dec=18):
    n = int(0.22 * SR); tt = np.arange(n) / SR
    s = lp(rs.standard_normal(n), 6000) * np.exp(-tt * dec) + 0.4 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 30)
    add(t0, s, vol, 0.1)
def hat(t0, vol=0.04):
    n = int(0.05 * SR); tt = np.arange(n) / SR; x = rs.standard_normal(n); x = x - lp(x, 7000)
    add(t0, x * np.exp(-tt * 70), vol, 0.3)
def crash(t0, vol=0.16, dec=2.2):
    n = int(2.2 * SR); tt = np.arange(n) / SR; x = rs.standard_normal(n); x = x - lp(x, 3000)
    add(t0, x * np.exp(-tt * dec), vol, -0.1); add(t0, x * np.exp(-tt * dec), vol * 0.8, 0.3)
def boom(t0, vol=0.45, dur=1.4):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(38 + 40 * np.exp(-tt * 6)) / SR) * np.exp(-tt * 2.5) + 0.5 * lp(rs.standard_normal(n), 300) * np.exp(-tt * 3)
    add(t0, s, vol)
def timp(t0, m, vol=0.35):
    n = int(0.7 * SR); tt = np.arange(n) / SR; f = mf(M(m)) * (1 + 0.08 * np.exp(-tt * 20))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5) + 0.25 * lp(rs.standard_normal(n), 900) * np.exp(-tt * 25)
    add(t0, s, vol)
def sweep(t0, dur, f0, f1, vol=0.12):
    n = int(dur * SR); tt = np.arange(n) / SR; f = f0 * (f1 / f0) ** (tt / dur)
    ph = np.cumsum(f / SR) % 1; w = np.where(ph < 0.5, 1.0, -1.0)
    add(t0, lp(w * np.linspace(1, 0, n) ** 0.7, 4000), vol)
def swell(t0, dur, vol=0.12):
    n = int(dur * SR); tt = np.arange(n) / SR; x = rs.standard_normal(n); x = x - lp(x, 2500)
    add(t0, x * (tt / dur) ** 2.2, vol)
def seq(t0, items, v='lead', vel=1.0, b=0.5):
    t = t0
    for m, beats in items:
        if m: note(t, beats * b * 0.96, m, v, vel)
        t += beats * b
    return t

# ===== S1 0–8 夜の九州（ヘ長調の子もり歌）
seq(0.0, [('A4',1.5),('G4',.5),('F4',1),('C5',1),('D5',3),('C5',1),('Bb4',1.5),('C5',.5),('D5',1),('F5',1),('E5',2),('G4',2)], 'lead', 0.8)
for k, ch in enumerate([['F3','A3','C4','A3'],['D3','F3','A3','F3'],['Bb2','D3','F3','D3'],['C3','E3','G3','E3']]):
    for j in range(8): note(k * 2 + j * 0.25, 0.22, ch[j % 4], 'arp', 0.9)
for k, r in enumerate(['F2','D2','Bb1','C2']):
    tri(k * 2, 0.95, r, 0.17); tri(k * 2 + 1, 0.95, r, 0.17)
# ===== S2 8–12 明かりが消える
sweep(8.0, 0.95, 1300, 55, 0.13); boom(8.05, 0.5, 1.8)
tri(8.5, 3.4, 'D2', 0.2, a=0.8, rel=0.3)
note(9.0, 2.8, 'A3', 'pad', 1.1); note(9.0, 2.8, 'Bb3', 'pad', 1.0)
for t in (9.3, 9.55, 10.5, 10.75): kick(t, 0.32)
swell(10.9, 1.1, 0.14)
# ===== S3 12–22.5 闇の発電所（3拍子、1小節＝1.5秒）
roots = ['D2','D2','Bb1','Bb1','G1','A1','A1']
stab = {'D':['D4','F4','A4'], 'Bb':['D4','F4','Bb4'], 'G':['D4','G4','Bb4'], 'A':['C#4','E4','A4']}
chs = ['D','D','Bb','Bb','G','A','A']
for k in range(7):
    t0 = 12 + 1.5 * k; r = M(roots[k])
    for j, iv in enumerate([0, 0, 12, 0, 7, 12]): tri(t0 + j * 0.25, 0.22, r + iv, 0.2)
    kick(t0, 0.45); kick(t0 + 0.75, 0.25); snare(t0 + 1.0, 0.18)
    for j in range(6): hat(t0 + j * 0.25, 0.035 if j % 2 else 0.05)
    timp(t0, roots[k][:-1] + '2', 0.22)
    for off in (0.5, 1.0):
        for m in stab[chs[k]]: note(t0 + off, 0.14, m, 'harm', 0.9)
crash(12.0, 0.17)
seq(12.0, [('D5',1),('F5',.5),('E5',.5),('D5',1),('A4',2),('D5',1),('F5',1),('Bb4',.5),('C5',.5),('D5',1),('D5',2),('F5',1),('G5',1),('F5',.5),('E5',.5),('D5',1),('C#5',3),('E5',1),('C#5',1),('A4',1)], 'lead', 0.9)
seq(12.0, [('D4',1),('F4',.5),('E4',.5),('D4',1),('A3',2),('D4',1),('F4',1),('Bb3',.5),('C4',.5),('D4',1),('D4',2),('F4',1),('G4',1),('F4',.5),('E4',.5),('D4',1),('C#4',3),('E4',1),('C#4',1),('A3',1)], 'lead2', 0.9)
# ===== S4 22.5–26.5 ボスたち
for m in ['Bb3','D4','F4']: note(22.5, 1.95, m, 'pad', 1.3)
for m in ['A3','C#4','E4']: note(24.5, 1.9, m, 'pad', 1.5)
tri(22.5, 1.95, 'Bb1', 0.2); tri(24.5, 1.9, 'A1', 0.22)
for i, m in enumerate(['D5','Eb5','E5','F5','F#5','G5','G#5']):
    t0 = 22.75 + i * 0.3; timp(t0, 'D2' if i % 2 == 0 else 'A1', 0.3); note(t0, 0.12, m, 'harm', 1.6)
boom(25.0, 0.4, 1.2); crash(25.0, 0.12)
swell(25.6, 0.85, 0.1)
# ===== S5 26.5–31.5 新人指令員
for m in ['D4','F4','A4']: note(26.5, 1.9, m, 'pad', 1.2)
for j in range(16): tri(26.5 + j * 0.25, 0.2, 'D2', 0.12 + 0.08 * j / 16)
seq(28.4, [('D4',.5),('E4',.5),('F4',.5),('G4',.5),('A4',.5),('Bb4',.5),('C5',.5),('D5',.5)], 'lead', 0.85)
for j in range(8): tri(28.4 + j * 0.25, 0.2, 'A1' if j < 4 else 'Bb1', 0.2)
note(30.4, 1.02, 'G5', 'lead', 1.0); note(30.4, 1.02, 'G4', 'lead2', 1.0)
for m in ['G3','B3','D4','F4']: note(30.4, 1.02, m, 'harm', 1.2)
for j in range(4): tri(30.4 + j * 0.25, 0.22, 'G1', 0.24)
for j in range(int((31.45 - 28.9) / 0.125)):
    t = 28.9 + j * 0.125; snare(t, 0.05 + 0.2 * (j / 20) ** 1.5, 26)
for t in (29.95, 30.95): crash(t, 0.07, 6)
# ===== S6 31.5–46 タイトルのファンファーレ（ハ長調）
T6 = 31.5
seq(T6, [('C5',1.5),('G4',.5),('C5',1),('E5',1),('G5',2),('F5',1),('E5',1),('D5',1.5),('E5',.5),('F5',1),('D5',1),('G5',3),(None,1),('A5',1.5),('G5',.5),('F5',1),('E5',1),('F5',1),('D5',1),('G5',1),('B4',1)], 'lead', 1.0)
seq(T6, [('C4',1.5),('G3',.5),('C4',1),('E4',1),('G4',2),('F4',1),('E4',1),('D4',1.5),('E4',.5),('F4',1),('D4',1),('G4',3),(None,1),('A4',1.5),('G4',.5),('F4',1),('E4',1),('F4',1),('D4',1),('G4',1),('B3',1)], 'lead2', 1.0)
CH = [['G3','C4','E4'],['G3','C4','E4'],['G3','B3','F4'],['G3','C4','E4'],['A3','C4','F4'],['A3','D4','F4'],['G3','B3','F4']]
BS = [('C2','G2'),('C2','G2'),('G1','D2'),('C2','G2'),('F2','C2'),('D2','G1')]
for bar in range(6):
    t0 = T6 + bar * 2
    for bt, off in enumerate((0.5, 1.5)):
        chd = CH[bar] if not (bar == 5 and bt == 1) else CH[6]
        for m in chd: note(t0 + off, 0.2, m, 'harm', 1.1)
    tri(t0, 0.48, BS[bar][0], 0.24); tri(t0 + 1.0, 0.48, BS[bar][1], 0.24)
    kick(t0, 0.45); kick(t0 + 1.0, 0.35); snare(t0 + 0.5, 0.2); snare(t0 + 1.5, 0.2)
    for j in range(8): hat(t0 + j * 0.25, 0.04)
    if bar in (1, 3, 5):
        for j in range(4): snare(t0 + 1.5 + j * 0.125, 0.08 + 0.03 * j, 26)
crash(T6, 0.2)
TF = T6 + 12  # 43.5 最後の和音
note(TF, 2.3, 'C5', 'lead', 1.0); note(TF, 2.3, 'C4', 'lead2', 1.0)
for m in ['C4','E4','G4']: note(TF, 2.3, m, 'pad', 2.2)
tri(TF, 2.3, 'C2', 0.26, rel=0.2); kick(TF, 0.5); crash(TF, 0.2, 1.4); boom(TF, 0.25, 1.5)

# ===== 仕上げ：かんたんな残響、音量、フェード
def verb(x):
    y = x.copy()
    for dl, g in ((0.089, 0.28), (0.131, 0.22), (0.173, 0.16)):
        d = int(dl * SR); z = np.zeros_like(x); z[d:] = x[:-d] * g; y += z
    return y
L = verb(L); R = verb(R)
t = np.arange(N) / SR
fade = np.clip(t / 0.6, 0, 1) * np.clip((DUR - t) / 1.3, 0, 1)
L *= fade; R *= fade
pk = max(np.abs(L).max(), np.abs(R).max()); L = L / pk * 0.89; R = R / pk * 0.89
data = (np.stack([L, R], 1) * 32767).astype('<i2')
with wave.open('music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
print('ok', pk)
