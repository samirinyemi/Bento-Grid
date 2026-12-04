// A sample set of "work", drawn in the browser. Six pieces in different
// shapes so the layout has tall, wide and square pictures to place.

const F = 'Outfit, sans-serif';

function make(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  return new Promise((resolve) => c.toBlob((blob) => resolve({ blob, w, h }), 'image/jpeg', 0.92));
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}

const pieces = [
  // Poster, 3:4
  (g, w, h) => {
    g.fillStyle = '#141414';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#E4FF3A';
    g.beginPath();
    g.arc(w * 0.78, h * 0.3, w * 0.52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#141414';
    g.beginPath();
    g.arc(w * 0.78, h * 0.3, w * 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#F4F4F2';
    g.font = `300 ${w * 0.15}px ${F}`;
    ['Form', 'follows', 'feeling'].forEach((t, i) => g.fillText(t, w * 0.08, h * 0.68 + i * w * 0.155));
    g.font = `400 ${w * 0.03}px ${F}`;
    g.fillStyle = '#A6A6A3';
    g.fillText('Poster series, no. 4', w * 0.08, h * 0.95);
  },
  // Phone screen, tall
  (g, w, h) => {
    g.fillStyle = '#F4F4F2';
    g.fillRect(0, 0, w, h);
    const p = w * 0.07;
    g.fillStyle = '#141414';
    g.font = `400 ${w * 0.04}px ${F}`;
    g.fillText('9:41', p, p * 1.1);
    g.font = `400 ${w * 0.075}px ${F}`;
    g.fillText('Good morning', p, h * 0.12);
    g.fillStyle = '#E4FF3A';
    rr(g, p, h * 0.16, w - p * 2, h * 0.3, w * 0.08);
    g.fill();
    g.fillStyle = '#151A00';
    g.font = `300 ${w * 0.26}px ${F}`;
    g.fillText('86%', p * 1.8, h * 0.4);
    g.font = `400 ${w * 0.045}px ${F}`;
    g.fillText('Focus this week', p * 1.8, h * 0.22);
    const cw = (w - p * 3) / 2;
    [['#141414', '#F4F4F2', '12', 'Sessions'], ['#E9E9E6', '#141414', '4h', 'Deep work']].forEach(([bg, ink, n, l], i) => {
      g.fillStyle = bg;
      rr(g, p + i * (cw + p), h * 0.49, cw, h * 0.2, w * 0.07);
      g.fill();
      g.fillStyle = ink;
      g.font = `300 ${w * 0.15}px ${F}`;
      g.fillText(n, p * 1.7 + i * (cw + p), h * 0.62);
      g.font = `400 ${w * 0.04}px ${F}`;
      g.fillText(l, p * 1.7 + i * (cw + p), h * 0.665);
    });
    g.fillStyle = '#E9E9E6';
    rr(g, p, h * 0.72, w - p * 2, h * 0.14, w * 0.07);
    g.fill();
    g.fillStyle = '#141414';
    rr(g, w * 0.3, h * 0.9, w * 0.4, h * 0.06, h);
    g.fill();
  },
  // Brand banner, 16:9
  (g, w, h) => {
    g.fillStyle = '#5F7D8E';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(244,244,242,0.18)';
    for (let x = w * 0.03; x < w; x += w * 0.04) for (let y = h * 0.05; y < h; y += w * 0.04) {
      g.beginPath();
      g.arc(x, y, w * 0.003, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#F4F4F2';
    g.font = `400 ${h * 0.22}px ${F}`;
    g.fillText('Northwind', w * 0.08, h * 0.58);
    g.font = `300 ${h * 0.05}px ${F}`;
    g.fillText('Sailing gear, made to last', w * 0.085, h * 0.7);
    g.fillStyle = '#E4FF3A';
    g.beginPath();
    g.moveTo(w * 0.8, h * 0.3);
    g.lineTo(w * 0.9, h * 0.7);
    g.lineTo(w * 0.7, h * 0.7);
    g.closePath();
    g.fill();
  },
  // Type specimen, square
  (g, w, h) => {
    g.fillStyle = '#F3E97C';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#141414';
    g.font = `300 ${w * 0.55}px ${F}`;
    g.fillText('Aa', w * 0.06, h * 0.62);
    g.font = `400 ${w * 0.04}px ${F}`;
    g.fillText('ABCDEFGHIJKLM', w * 0.08, h * 0.8);
    g.fillText('abcdefghijklm 0123456789', w * 0.08, h * 0.86);
    g.fillStyle = 'rgba(20,20,20,0.5)';
    g.fillText('Specimen, light 300', w * 0.08, h * 0.93);
  },
  // Logo grid, 3:2
  (g, w, h) => {
    g.fillStyle = '#E9E9E6';
    g.fillRect(0, 0, w, h);
    const s = h * 0.36;
    const ox = (w - s * 3.4) / 2;
    const oy = (h - s * 2.2) / 2;
    const cols = ['#141414', '#F2A23C', '#B9A48F', '#5F7D8E', '#141414', '#E4FF3A'];
    cols.forEach((c, i) => {
      const x = ox + (i % 3) * s * 1.2;
      const y = oy + Math.floor(i / 3) * s * 1.2;
      g.fillStyle = c;
      g.beginPath();
      if (i % 2) g.arc(x + s / 2, y + s, s / 2, Math.PI, 0);
      else g.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
      g.fill();
    });
  },
  // Packaging, 4:5
  (g, w, h) => {
    g.fillStyle = '#B9A48F';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(20,20,20,0.08)';
    for (let i = -h; i < w; i += w * 0.06) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + w * 0.03, 0);
      g.lineTo(i + w * 0.03 + h, h);
      g.lineTo(i + h, h);
      g.fill();
    }
    g.fillStyle = '#F4F4F2';
    rr(g, w * 0.18, h * 0.24, w * 0.64, h * 0.52, w * 0.04);
    g.fill();
    g.fillStyle = '#141414';
    g.textAlign = 'center';
    g.font = `400 ${w * 0.035}px ${F}`;
    g.fillText('Small batch', w / 2, h * 0.34);
    g.font = `300 ${w * 0.13}px ${F}`;
    g.fillText('Coffee', w / 2, h * 0.5);
    g.font = `400 ${w * 0.03}px ${F}`;
    g.fillText('Roasted on Mondays', w / 2, h * 0.68);
  },
];

const sizes = [
  [1200, 1600],
  [900, 1950],
  [1920, 1080],
  [1400, 1400],
  [1500, 1000],
  [1280, 1600],
];

export async function makeSamples() {
  await document.fonts.load(`300 40px Outfit`);
  await document.fonts.load(`400 40px Outfit`);
  return Promise.all(pieces.map((draw, i) => make(sizes[i][0], sizes[i][1], draw)));
}
