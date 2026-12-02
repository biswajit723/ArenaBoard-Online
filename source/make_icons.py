from PIL import Image, ImageDraw
import math
def sword(d, cx, cy, ang, L, s):
    ca, sa = math.cos(ang), math.sin(ang)
    def pt(x, y): return (cx + x*ca - y*sa, cy + x*sa + y*ca)
    w = L*0.055
    blade = [pt(-L*0.18, -w), pt(L*0.42, -w), pt(L*0.5, 0), pt(L*0.42, w), pt(-L*0.18, w)]
    d.polygon(blade, fill=(255,255,255))
    d.polygon([pt(-L*0.16,-w*0.25),pt(L*0.4,-w*0.25),pt(L*0.4,w*0.25),pt(-L*0.16,w*0.25)], fill=(255,214,170))
    g = L*0.16
    d.polygon([pt(-L*0.2,-g),pt(-L*0.16,-g),pt(-L*0.16,g),pt(-L*0.2,g)], fill=(255,200,60))
    d.polygon([pt(-L*0.42,-w*0.9),pt(-L*0.2,-w*0.9),pt(-L*0.2,w*0.9),pt(-L*0.42,w*0.9)], fill=(60,25,10))
    r = w*1.5; x, y = pt(-L*0.45, 0); d.ellipse([x-r, y-r, x+r, y+r], fill=(255,200,60))
def icon(size, maskable):
    S = size*4
    img = Image.new('RGBA', (S, S), (0,0,0,0))
    bg = Image.new('RGBA', (S, S))
    px = bg.load()
    for y in range(S):
        for x in range(S):
            t = (x + y) / (2*S)
            r = int(255*(1-t) + 120*t); g = int(122*(1-t) + 30*t); b = int(26*(1-t) + 8*t)
            px[x, y] = (r, g, b, 255)
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    if maskable: md.rectangle([0, 0, S, S], fill=255)
    else: md.rounded_rectangle([0, 0, S-1, S-1], radius=int(S*0.22), fill=255)
    img.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(img)
    L = S*(0.62 if maskable else 0.78)
    sword(d, S/2, S/2, math.radians(-45), L, S)
    sword(d, S/2, S/2, math.radians(-135), L, S)
    return img.resize((size, size), Image.LANCZOS)
out = '/home/claude/online/site/icons/'
icon(192, False).save(out+'icon-192.png'); icon(512, False).save(out+'icon-512.png')
icon(512, True).save(out+'icon-maskable-512.png'); icon(180, True).convert('RGB').save(out+'apple-touch-icon.png')
print('icons ok')
