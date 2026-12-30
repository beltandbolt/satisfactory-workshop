# Texture de gazon ras : des milliers de brins courts et fins, clairs ou sombres sur fond transparent, bons pour le vert comme pour le charbon. Se répète sans couture. python3 tools/build-grass.py img/grass.webp
import sys, numpy as np
from PIL import Image, ImageDraw
N, K = 768, 4; M = N * K; R = np.random.default_rng(11); U = M / 384  # 768 px montrés sur 384 ; dessin 4 fois plus grand, puis réduit
def soft(a, s):  # flou qui boucle
    f = np.fft.fftfreq(len(a)); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None] ** 2))).real
def flow(s): a = soft(R.standard_normal((N, N)), s); return a / a.std()
lean = flow(34) * .34 + flow(13) * .26  # le sens du poil change doucement d'une touffe à l'autre
im = Image.new('L', (M, M), 104); d = ImageDraw.Draw(im)
for i in range(15000):  # posés au hasard, chacun recouvre les précédents
    x, y = R.uniform(0, M, 2); a = lean[int(y / K), int(x / K)] + R.normal(0, .42); L, w, c = R.uniform(5.5, 12) * U, R.uniform(.5, .95) * U, R.normal(0, .34)
    t = np.linspace(0, 1, 5); b = a + c * t; px = np.concatenate([[0], np.cumsum(np.sin(b[1:]) * L / 4)]); py = -np.concatenate([[0], np.cumsum(np.cos(b[1:]) * L / 4)]); h = w / 2 * (1 - t ** 2.2); nx, ny = np.cos(b) * h, np.sin(b) * h
    v = R.normal(128, 26); sh = [(x + dx, y + dy) for dx in (-M, 0, M) for dy in (-M, 0, M) if -L < x + dx < M + L and -L < y + dy < M + L]
    for X, Y in sh:
        for k in range(4): d.polygon([(X + px[k] + nx[k] + .5 * U, Y + py[k] + ny[k] + .3 * U), (X + px[k + 1] + nx[k + 1] + .5 * U, Y + py[k + 1] + ny[k + 1] + .3 * U), (X + px[k + 1], Y + py[k + 1]), (X + px[k], Y + py[k])], fill=70)  # ombre portée, à droite comme partout dans l'app
        for k in range(4): d.polygon([(X + px[k] - nx[k], Y + py[k] - ny[k]), (X + px[k + 1] - nx[k + 1], Y + py[k + 1] - ny[k + 1]), (X + px[k + 1] + nx[k + 1], Y + py[k + 1] + ny[k + 1]), (X + px[k] + nx[k], Y + py[k] + ny[k])], fill=int(np.clip(v - 34 + 17 * k, 0, 255)))  # le pied dans l'ombre, la pointe au soleil
v = np.asarray(im.resize((N, N), Image.LANCZOS), float); v -= soft(v, 11); v /= v.std()  # sans taches larges : aucun motif ne se répète à l'œil
q = np.digitize(v, [-1.6, -.68, .6, 1.4, 2.6]); pal = np.array([(0, 0, 0, 34), (0, 0, 0, 16), (0, 0, 0, 0), (255, 255, 255, 12), (255, 255, 255, 25), (255, 255, 255, 40)], np.uint8)  # six teintes suffisent, et le fichier reste léger
Image.fromarray(pal[q], 'RGBA').save(sys.argv[1], lossless=True, quality=100, method=6)
