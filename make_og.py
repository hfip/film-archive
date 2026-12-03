from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

W, H = 1200, 630
base = Image.new('RGB', (W, H), '#14100c')

# soft glows
glow = Image.new('RGB', (W, H), '#14100c')
gd = ImageDraw.Draw(glow)
gd.ellipse((700, -300, 1350, 330), fill='#4a1e16')
gd.ellipse((880, 380, 1500, 940), fill='#332411')
glow = glow.filter(ImageFilter.GaussianBlur(130))
base = Image.blend(base, glow, 0.9)

# poster fan (left side)
specs = [
    ('posters/rashomon-kurosawa.jpg', -9, 32, 150, 260, 0.5),
    ('posters/cleo-from-5-to-7-agnes.jpg', 0, 178, 108, 280, 1.0),
    ('posters/in-the-mood-for-love-2000-hkg.jpg', 9, 330, 140, 265, 0.8),
]
for path, ang, x, y, w, op in specs:
    im = Image.open(path).convert('RGB')
    h = int(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    im = im.rotate(ang, expand=True, resample=Image.BICUBIC)
    if op < 1:
        im = Image.blend(Image.new('RGB', im.size, '#14100c'), im, op)
    base.paste(im, (x, y))

d = ImageDraw.Draw(base)

kufi = '/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf'
kufi_reg = '/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf'
f_title = ImageFont.truetype(kufi, 74)
f_sub = ImageFont.truetype(kufi_reg, 29)
f_small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', 18)

RIGHT = 1120
d.rectangle((RIGHT - 92, 132, RIGHT, 137), fill='#b98a3c')
d.text((RIGHT, 168), 'أرشيف السينما', font=f_title, fill='#f7f0e2', anchor='ra', direction='rtl', language='ar')
d.text((RIGHT, 312), 'مكتبة من 1735 فيلمًا', font=f_sub, fill='#c9b99f', anchor='ra', direction='rtl', language='ar')
d.text((RIGHT, 366), 'من أرشيف الإنترنت', font=f_sub, fill='#a2957f', anchor='ra', direction='rtl', language='ar')
d.text((RIGHT, 424), 'اختر بوسترًا وافتح الفيلم', font=f_sub, fill='#7d7261', anchor='ra', direction='rtl', language='ar')
d.text((RIGHT, 528), 'CINEMA ARCHIVE', font=f_small, fill='#b98a3c', anchor='ra')

base.save('og.jpg', quality=90)
print(os.path.getsize('og.jpg'))
