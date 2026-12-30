# Texture de métal brossé : un grain couché et quelques micro-rayures. Se répète sans couture. python3 tools/build-brush.py img/brush.webp
import sys, numpy as np
from PIL import Image
N = 768; R = np.random.default_rng(7)
def along(a, k):  # flou horizontal qui boucle
    f = np.fft.rfft(a, axis=1); x = np.minimum(np.arange(N), N - np.arange(N)); g = np.exp(-x / k); g /= g.sum(); return np.fft.irfft(f * np.fft.rfft(g), n=N, axis=1)
# le grain : chaque ligne a sa propre longueur de brin, du très court au très long
w = R.dirichlet((.8, .8, .8, .8), N)[:, :, None] ** .5
g = sum(w[:, i] * along(R.standard_normal((N, N)), k) * k ** .5 for i, k in enumerate((9, 34, 110, 320))); g /= g.std()
v = g * .0082
yy, xx = np.mgrid[0:N, 0:N]
def scratch(cx, cy, L, a, k, w, bow=0):  # une rayure : à peine courbe, plus claire au milieu ou vers un bout, éteinte aux extrémités
    global v
    dx = (xx - cx + N / 2) % N - N / 2; dy = (yy - cy + N / 2) % N - N / 2
    s = dx * np.cos(a) + dy * np.sin(a); u = s / (L / 2); t = -dx * np.sin(a) + dy * np.cos(a) - bow * (u ** 2 - .33)
    m = R.uniform(-.5, .5); e = np.clip(1 - u ** 2, 0, 1) ** 1.5 * np.exp(-((u - m) / 1.1) ** 2)
    v = v + k * e * np.exp(-(t / w) ** 2) - k * .5 * e * np.exp(-((t - 1.9 * w - .5) / .75) ** 2)
# beaucoup de courtes, peu de longues ; plus une rayure est longue, plus elle est pâle
for i in range(64):
    L = float(np.clip(R.lognormal(4.15, .95), 9, 620)); scratch(R.uniform(0, N), R.uniform(0, N), L, R.normal(-.02, .055), R.uniform(.03, .1) * min(1, (70 / L) ** .35), R.uniform(.38, .8), R.normal(0, 1.6) * min(1, L / 200))
# quelques-unes en travers, groupées par deux ou trois comme un vrai frottement
for i in range(5):
    cx, cy, a = R.uniform(0, N), R.uniform(0, N), R.uniform(-.75, -.25)
    for j in range(R.integers(1, 4)): scratch(cx + R.normal(0, 16), cy + R.normal(0, 9), float(R.uniform(18, 170)), a + R.normal(0, .05), R.uniform(.025, .06), R.uniform(.4, .65), R.normal(0, 2))
al = np.clip(np.abs(v), 0, .13); im = np.zeros((N, N, 4), np.uint8); im[..., :3] = np.where(v > 0, 255, 0)[..., None]; im[..., 3] = np.round(al * 255)
Image.fromarray(im, 'RGBA').save(sys.argv[1], quality=40, alpha_quality=58, method=6)
