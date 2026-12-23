"""產生 assets/planets/earth_sea.webp:海洋 = 白、陸地與冰 = 黑(2048×1024,經緯度展開)。
由 earth_4k.webp(NASA Blue Marble)的顏色判斷,用來做海面反光(earthfx.js、solar.js)。大湖沒有算進去。"""
import os
import numpy as np
from PIL import Image, ImageFilter
d = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'assets', 'planets')
a = np.asarray(Image.open(os.path.join(d, 'earth_4k.webp')).convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
m = (b - r > 14) & (b - g > 4) & (r < 90) & (r + g + b < 330)
Image.fromarray((m * 255).astype('uint8')).resize((2048, 1024), Image.LANCZOS).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1)).save(os.path.join(d, 'earth_sea.webp'), quality=70, method=6)
