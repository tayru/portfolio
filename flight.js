// Сцена первого экрана и пролёт по проектам. WebGL без библиотек.
// Холст один: на первом экране показывает терминал, по кнопке переезжает в окно пролёта,
// где камерой и превращениями управляет прокрутка.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains("fly")) return; // класс ставит скрипт в head, если анимация разрешена
  const canvas = document.getElementById("fl-gl"), view = document.getElementById("fl-view"), flight = document.getElementById("fl");
  const hero = document.getElementById("fl-hero"), dialog = document.getElementById("fl-dialog"), launch = document.getElementById("fl-launch");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) { root.classList.remove("fly"); return; }

  const TAU = Math.PI * 2, N = innerWidth < 832 ? 24000 : 64000;
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  // Фигура собирается из отрезков, точки раскладываются по ним пропорционально длине.
  function shape(draw) {
    // Номер подвижной группы хранится вместе с яркостью: w = яркость + 2 * группа.
    const seg = []; let grp = 0;
    const line = (a, b, glow = 0, w = 1) => seg.push([a, b, glow + 2 * grp, w]);
    const path = (pts, glow, w, close) => {
      for (let i = 1; i < pts.length; i++) line(pts[i - 1], pts[i], glow, w);
      if (close) line(pts[pts.length - 1], pts[0], glow, w);
    };
    draw({ line, path, group: n => { grp = n; } });
    const cum = []; let total = 0;
    for (const [a, b, , w] of seg) cum.push(total += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * w);
    const out = new Float32Array(N * 4);
    for (let i = 0, j = 0; i < N; i++) {
      const t = (i + rnd()) / N * total;
      while (j < seg.length - 1 && cum[j] < t) j++;
      const [a, b, g, w] = seg[j], k = rnd();
      for (let c = 0; c < 3; c++) out[i * 4 + c] = a[c] + (b[c] - a[c]) * k + (rnd() - .5) * .005;
      out[i * 4 + 3] = g;
    }
    // Перемешивание: соседние точки разлетаются в разные части следующей фигуры.
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      for (let c = 0; c < 4; c++) { const x = out[i * 4 + c]; out[i * 4 + c] = out[j * 4 + c]; out[j * 4 + c] = x; }
    }
    return out;
  }
  const ring = (f, n = 48) => Array.from({ length: n }, (_, i) => f(i / n * TAU));

  const terminal = shape(({ line, path }) => {
    for (let m = 0; m < 3; m++) {
      const yaw = m * TAU / 3;
      const at = (x, y, z) => [x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw)];
      const w = .36, b = -.3, t = .92, zf = .8, tilt = .06;
      const q = (u, y, d = 0) => at(u, y, zf - d - (y - .3) * tilt);
      for (const d of [0, .07]) path([q(-w, b, d), q(w, b, d), q(w, t, d), q(-w, t, d)], d ? .15 : .5, d ? 1 : 2, true);
      for (const [u, y] of [[-w, b], [w, b], [w, t], [-w, t]]) line(q(u, y), q(u, y, .07), .3, 1);
      // Схема салона на экране.
      const cx = .12, hull = [];
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; hull.push(q(cx + .12 * Math.cos(a), .62 + .2 * Math.sin(a))); }
      path([q(cx + .12, -.22), ...hull, q(cx - .12, -.22)], .25, 1.1, true);
      path([q(cx - .12, .28), q(-.28, .06), q(-.28, -.02), q(cx - .12, .06)], .15, .8);
      path([q(cx + .12, .28), q(.34, .14), q(.34, .06), q(cx + .12, .06)], .15, .8);
      for (let r = 0; r < 17; r++) for (const u of [-.085, -.05, .03, .065]) {
        const y = .56 - r * .045, hot = r === 7 && u === -.05;
        path([q(cx + u, y), q(cx + u + .022, y), q(cx + u + .022, y - .026), q(cx + u, y - .026)], hot ? 1 : .22, hot ? 7 : .9, true);
      }
      [.78, .7, .42, .34].forEach((y, i) => line(q(-.3, y), q(i % 2 ? -.13 : -.08, y), .3, 1));
      path([q(-.3, .56), q(-.1, .56), q(-.1, .49), q(-.3, .49)], .8, 1.4, true);
      // Круглый экран под основным.
      for (const r of [.135, .12, .05]) path(ring(a => at(r * Math.cos(a), -.43 + r * Math.sin(a) * .8, .86 + Math.sin(a) * -.06), 40), r > .1 ? .85 : .5, 1.5, true);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; path(ring(k => at(.085 * Math.cos(a) + .018 * Math.cos(k), -.43 + (.085 * Math.sin(a) + .018 * Math.sin(k)) * .8, .86), 8), .6, 1, true); }
      // Стойка и основание.
      for (const u of [-.05, .05]) {
        const arm = [];
        for (let i = 0; i <= 16; i++) { const k = i / 16; arm.push(at(u, -.22 - k * .78, .74 - .4 * Math.sin(k * Math.PI * .5))); }
        path(arm, .15, 1.5);
      }
      for (const y of [-1, -1.07, -1.16]) path(ring(a => at(.3 * Math.cos(a), y, .38 + .3 * Math.sin(a)), 60), y === -1 ? .9 : .55, 1.4, true);
      ring(a => a, 30).forEach(a => line(at(.3 * Math.cos(a), -1, .38 + .3 * Math.sin(a)), at(.3 * Math.cos(a), -1.16, .38 + .3 * Math.sin(a)), .4, .5));
    }
    const h = .15;
    for (const y of [1.14, 1.42]) path([[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]], .4, 1.4, true);
    for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) line([x, 1.14, z], [x, 1.42, z], .4, 1.4);
    for (const z of [-h, h]) path(ring(a => [.08 * Math.cos(a), 1.28 + .08 * Math.sin(a), z], 24), 1, 1.5, true);
    for (const x of [-h, h]) path(ring(a => [x, 1.28 + .08 * Math.sin(a), .08 * Math.cos(a)], 24), 1, 1.5, true);
    for (const x of [-.03, .03]) line([x, -1, 0], [x, 1.14, 0], .05, .8);
  });

  const techRaw = shape(({ line, path }) => {
    // Документы слева, связанные фрагменты в центре, карточка с ответом справа.
    const marks = [];
    for (let p = 0; p < 5; p++) {
      const x = -1.38 + p * .13, z = -.55 + p * .27, y = .12 - p * .06, yaw = .55;
      const at = (u, v) => [x + u * Math.cos(yaw), y + v, z - u * Math.sin(yaw)];
      path([at(-.3, -.46), at(.3, -.46), at(.3, .34), at(.18, .46), at(-.3, .46)], .1, 1.5, true);
      path([at(.3, .34), at(.18, .34), at(.18, .46)], .1, 1);
      const hot = (p * 3 + 2) % 8;
      for (let r = 0; r < 8; r++) {
        const v = .27 - r * .085, e = r % 3 === 2 ? .02 : .22;
        line(at(-.22, v), at(e, v), r === hot ? 1 : 0, r === hot ? 3 : .6);
        if (r === hot) marks.push(at(e, v));
      }
    }
    const nodes = Array.from({ length: 64 }, (_, i) => {
      const h = 1 - 2 * (i + .5) / 64, a = i * 2.39996, r = Math.sqrt(1 - h * h), k = .56 * (.72 + rnd() * .38);
      return [r * Math.cos(a) * k + .05, h * k * 1.15, r * Math.sin(a) * k];
    });
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    nodes.forEach((a, i) => {
      const near = nodes.map((b, j) => [dist(a, b), j]).sort((x, y) => x[0] - y[0]).slice(1, 4);
      near.forEach(([, j]) => line(a, nodes[j], 0, .55));
      path(ring(t => [a[0] + .017 * Math.cos(t), a[1] + .017 * Math.sin(t), a[2]], 8), i % 9 === 0 ? 1 : .35, 2, true);
    });
    const out = [.78, .06, .2];
    marks.forEach((m, i) => {
      const n = nodes.reduce((best, q) => dist(q, m) + Math.abs(q[1] - m[1]) < dist(best, m) + Math.abs(best[1] - m[1]) ? q : best);
      line(m, n, .9, 1.2);
      const mid = nodes[(i * 13 + 5) % 64];
      line(n, mid, .9, 1.2); line(mid, out, .9, 1.2);
    });
    const c = (u, v) => [1.2 + u * Math.cos(-.45), v + .06, .1 - u * Math.sin(-.45)];
    path([c(-.42, -.4), c(.42, -.4), c(.42, .4), c(-.42, .4)], .55, 2.2, true);
    line(c(-.42, .24), c(.42, .24), .3, 1.2);
    [.1, 0, -.1].forEach((v, i) => line(c(-.33, v), c(i === 2 ? .05 : .32, v), .2, 1.6));
    path([c(-.33, -.32), c(.12, -.32), c(.12, -.2), c(-.33, -.2)], 1, 2.4, true);
    line(c(-.27, -.26), c(.05, -.26), 1, 3);
  });
  const clamp01 = x => Math.min(Math.max(x, 0), 1);
  const DIGGER = [-.22, -.53, .02], seats = [];
  let road; // точка дороги по доле пути и смещению полосы, нужна для движения самосвалов
  let ready = false;

  /* Салон, зал, карьер и документы нужны только для пролёта, поэтому строятся при первом запуске. */
  function prepare() {
    if (ready) return;
    // Техника карьера. at — локальные координаты машины: u вдоль, v вверх, w поперёк.
    function machinery(pen) {
      const line = (a, b, g, d) => pen.line(a, b, g, d * .6);
      const path = (pts, g, d, close) => pen.path(pts, g, d * .6, close);
      const frame = ([x, y, z], yaw, k) => (u, v, w) => [x + (u * Math.cos(yaw) + w * Math.sin(yaw)) * k, y + v * k, z + (-u * Math.sin(yaw) + w * Math.cos(yaw)) * k];
      const box = (at, u0, u1, v0, v1, w0, w1, g, d) => {
        for (const v of [v0, v1]) path([at(u0, v, w0), at(u1, v, w0), at(u1, v, w1), at(u0, v, w1)], g, d, true);
        for (const u of [u0, u1]) for (const w of [w0, w1]) line(at(u, v0, w), at(u, v1, w), g, d);
      };
      const wheel = (at, u, r, w, g) => { for (const q of [r, r * .5]) path(ring(a => at(u + q * Math.cos(a), r + q * Math.sin(a), w), 18), g, 4, true); };
      const track = (at, w) => {
        path([at(-.4, .02, w), at(.4, .02, w), at(.5, .12, w), at(.4, .22, w), at(-.4, .22, w), at(-.5, .12, w)], .6, 4, true);
        for (let i = 0; i < 5; i++) path(ring(a => at(-.32 + i * .16 + .06 * Math.cos(a), .11 + .06 * Math.sin(a), w), 10), .4, 2.5, true);
      };
      return {
        truck(pos, yaw, k) {
          const at = frame(pos, yaw, k);
          for (const w of [-.3, .3]) { wheel(at, -.36, .17, w, .6); wheel(at, .4, .17, w, .6); }
          box(at, -.6, .62, .2, .28, -.22, .22, .3, 2.5);
          box(at, .28, .58, .28, .6, -.24, .04, .6, 4);
          for (const w of [-.32, .32]) path([at(-.72, .5, w), at(-.5, .3, w), at(.18, .36, w), at(.3, .66, w), at(.7, .68, w), at(.28, .72, w), at(-.72, .64, w)], .65, 5, true);
          for (const [u, v] of [[-.72, .5], [-.72, .64], [.3, .66], [.7, .68]]) line(at(u, v, -.32), at(u, v, .32), .65, 4);
          path([at(-.66, .66, 0), at(-.35, .86, 0), at(0, .8, 0), at(.26, .72, 0)], .25, 3);
          line(at(.63, .34, -.16), at(.63, .34, -.1), 1, 12);
          line(at(.63, .34, .1), at(.63, .34, .16), 1, 12);
        },
        drill(pos, yaw, k) {
          const at = frame(pos, yaw, k);
          for (const w of [-.26, .26]) track(at, w);
          box(at, -.55, .4, .28, .62, -.22, .22, .5, 3.5);
          box(at, .12, .42, .62, .88, -.2, .06, .6, 4);
          for (const u of [.5, .66]) for (const w of [-.08, .08]) line(at(u, .1, w), at(u, 2.1, w), .65, 4);
          for (let i = 0; i < 10; i++) {
            const v = .1 + i * .2;
            for (const w of [-.08, .08]) line(at(i % 2 ? .5 : .66, v, w), at(i % 2 ? .66 : .5, v + .2, w), .45, 3);
          }
          path([at(.5, 2.1, -.08), at(.66, 2.1, -.08), at(.66, 2.1, .08), at(.5, 2.1, .08)], .6, 4, true);
          line(at(-.2, .62, 0), at(.5, 1.5, 0), .5, 4);
          path(ring(a => at(.58 + .13 * Math.cos(a), .01, .13 * Math.sin(a)), 18), .8, 4, true);
        },
        rod(pos, yaw, k) {
          const at = frame(pos, yaw, k);
          line(at(.58, 1.9, 0), at(.58, -.7, 0), 1, 6);
          path(ring(a => at(.58 + .07 * Math.cos(a), 1.7, .07 * Math.sin(a)), 12), 1, 5, true);
        },
        digger(pos, yaw, k, part) {
          const at = frame(pos, yaw, k);
          if (part === "base") { for (const w of [-.3, .3]) track(at, w); return; }
          box(at, -.6, .3, .3, .68, -.3, .3, .55, 4);
          box(at, .02, .32, .3, .82, .06, .3, .6, 4);
          for (const w of [-.06, .06]) {
            path([at(.28, .42, w), at(.72, 1.18, w), at(1.2, 1.3, w), at(1.22, 1.2, w), at(.82, 1.06, w), at(.4, .38, w)], .65, 5, true);
            path([at(1.12, 1.36, w), at(1.4, .52, w), at(1.31, .5, w), at(1.04, 1.28, w)], .65, 5, true);
          }
          for (const w of [-.18, .18]) path([at(1.4, .54, w), at(1.5, .3, w), at(1.28, .16, w), at(1.04, .26, w), at(1.16, .5, w)], .85, 6, true);
          for (const [u, v] of [[1.4, .54], [1.5, .3], [1.28, .16], [1.04, .26], [1.16, .5]]) line(at(u, v, -.18), at(u, v, .18), .85, 5);
        }
      };
    }

    const pitRaw = shape(({ line, path, group }) => {
      const rig = machinery({ line, path });
      const warp = (a, r) => 1 + .11 * Math.sin(a * 2 + .7) + .06 * Math.sin(a * 3 - r * 2) + .035 * Math.sin(a * 7 + 1.4);
      const at = (a, r, y) => [r * 1.18 * Math.cos(a) * warp(a, r), y, r * Math.sin(a) * warp(a, r)];
      const B = 8;
      for (let b = 0; b < B; b++) {
        const r = 1.32 - b * .112, y = .55 - b * .135;
        path(ring(a => at(a, r, y), 130), b === 4 ? 1 : .22, b === 4 ? 2.2 : 1.1, true);
        path(ring(a => at(a, r - .045, y - .135), 130), b === 4 ? .8 : .08, 1, true);
        ring(a => a, 90).forEach(a => line(at(a, r, y), at(a, r - .045, y - .135), b === 4 ? .9 : .05, .55));
      }
      const ramp = [];
      for (let i = 0; i <= 260; i++) { const k = i / 260; ramp.push(at(.4 + k * 8.2, 1.36 - k * .84, .56 - k * 1.08)); }
      road = (k, lane) => at(.4 + k * 8.2, 1.36 - k * .84 + lane, .56 - k * 1.08);
      path(ramp, .95, 1.7);
      for (let i = 0; i < 2; i++) path(ring(a => at(a, 1.45 + i * .12, .56 + .05 * Math.sin(i * 1.7) - i * .015), 110), .02, .45, true);
      // Подвижная техника строится в начале координат, место и поворот задаёт шейдер.
      for (let n = 1; n <= 3; n++) { group(n); rig.truck([0, 0, 0], 0, .19); }
      group(4); rig.digger([0, 0, 0], 0, .24, "top");
      group(0); rig.digger(DIGGER, .25, .24, "base");
      [[-2.35, 1.42, 2.6], [-1.2, 1.42, -.5], [-.15, 1.46, .5]].forEach(([a, r, yaw], n) => {
        group(0); rig.drill(at(a, r, .57), yaw, .25);
        group(5 + n); rig.rod(at(a, r, .57), yaw, .25);
      });
      group(0);
      rig.truck([.26, -.53, .1], 2.2, .19);
      // Рудное тело под дном.
      const ore = (a, k) => [.36 * Math.sin(k) * Math.cos(a) + .1, -.9 + .3 * Math.cos(k), .28 * Math.sin(k) * Math.sin(a)];
      for (let i = 1; i < 8; i++) path(ring(a => ore(a, i / 8 * Math.PI), 34), .75, .8, true);
      for (let i = 0; i < 12; i++) path(Array.from({ length: 15 }, (_, k) => ore(i / 12 * TAU, k / 14 * Math.PI)), .6, .6);
    });



    /* Салон и зал строятся вместе: у каждой точки кресла есть место и там, и там. */
    const pairs = [];
    let total = 0;
    const pair = (h0, h1, c0, c1, gh, gc, w, key) => {
      total += Math.hypot(h0[0] - h1[0], h0[1] - h1[1], h0[2] - h1[2]) * w;
      pairs.push({ h0, h1, c0, c1, gh, gc, key, cum: total });
    };
    for (let r = 0; r < 12; r++) {
      const R = .62 + r * .105, y = -.6 + r * .09 + r * r * .004, n = 13 + r * 3;
      for (let i = 0, num = 0; i < n; i++) {
        const a = (i / (n - 1) - .5) * 2.3;
        if (Math.abs(Math.abs(a) - .42) < .05) continue;
        const d = .032, s = seats.length, col = s % 6, rowC = Math.floor(s / 6);
        const hallAt = (u, v, w) => [(R + w) * Math.sin(a) + u * Math.cos(a), y + v, .95 - (R + w) * Math.cos(a) + u * Math.sin(a)];
        const cx = (col - 2.5) * .15 + (col > 2 ? .09 : -.09), cz = .5 - rowC * .21;
        const cabAt = (u, v, w) => [cx + u * 1.75, -.36 + v * 2.7, cz - w * 1.9];
        const seg = [[-d, 0, 0], [d, 0, 0], [d, .07, .012], [-d, .07, .012], [-d, 0, 0]];
        const base = [[-d, 0, 0], [-d, 0, -.045], [d, 0, -.045], [d, 0, 0]];
        const vip = r < 3;
        for (const [list, g] of [[seg, vip ? .5 : .16], [base, vip ? .45 : .1]])
          for (let k = 1; k < list.length; k++) pair(hallAt(...list[k - 1]), hallAt(...list[k]), cabAt(...list[k - 1]), cabAt(...list[k]), g, rowC % 7 === 3 ? .55 : .14, 1, [R, a]);
        seats.push({ row: r + 1, num: ++num, at: hallAt, center: hallAt(0, .035, 0), seg, base });
      }
    }
    // Точки сцены в салоне становятся рёбрами фюзеляжа.
    const hoops = 26, per = 24;
    for (let n = 0; n < hoops * per; n++) {
      const ringY = n % 2 ? -.72 : -.64, e = k => k / (hoops * per / 2) * TAU;
      const m = Math.floor(n / 2), st = k => [.5 * Math.cos(e(k)), ringY, .85 + .26 * Math.sin(e(k))];
      const hoop = Math.floor(n / per), f = (n % per) / per;
      const arc = q => { const t = -.35 + q * (Math.PI + .7); return [.72 * Math.cos(t), -.02 + .56 * Math.sin(t), .8 - hoop * .44]; };
      pair(st(m), st(m + 1), arc(f), arc(f + 1 / per), .62, .3, 11, [.3, e(m) - Math.PI]);
    }

    const hall = new Float32Array(N * 4), cabin = new Float32Array(N * 4), hallKey = [];
    {
      const order = Array.from({ length: N }, (_, i) => i);
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (let i = 0, j = 0; i < N; i++) {
        const t = (i + rnd()) / N * total;
        while (j < pairs.length - 1 && pairs[j].cum < t) j++;
        const p = pairs[j], k = rnd(), o = order[i] * 4;
        for (let c = 0; c < 3; c++) {
          const jit = (rnd() - .5) * .005;
          hall[o + c] = p.h0[c] + (p.h1[c] - p.h0[c]) * k + jit;
          cabin[o + c] = p.c0[c] + (p.c1[c] - p.c0[c]) * k + jit;
        }
        hall[o + 3] = p.gh; cabin[o + 3] = p.gc; hallKey[order[i]] = p.key;
      }
    }

    /* Карьер переставляется под зал: дальние ряды становятся верхними уступами, дуга замыкается в кольцо. */
    const pit = new Float32Array(N * 4);
    {
      const moving = [], still = [];
      for (let i = 0; i < N; i++) (pitRaw[i * 4 + 3] >= 1.999 ? moving : still).push(i);
      const pick = new Set(); while (pick.size < moving.length) pick.add(Math.floor(rnd() * N));
      const free = [], taken = [...pick];
      for (let i = 0; i < N; i++) if (!pick.has(i)) free.push(i);
      const copy = (to, from) => { for (let c = 0; c < 4; c++) pit[to * 4 + c] = pitRaw[from * 4 + c]; };
      taken.forEach((to, n) => copy(to, moving[n]));
      const phi = i => Math.atan2(pitRaw[i * 4] / 1.18, -pitRaw[i * 4 + 2]);
      const slabs = 30, sortSlabs = (list, radial, angle) => {
        list.sort((x, y) => radial(x) - radial(y));
        const out = [];
        for (let k = 0; k < slabs; k++) out.push(...list.slice(Math.floor(k * list.length / slabs), Math.floor((k + 1) * list.length / slabs)).sort((x, y) => angle(x) - angle(y)));
        return out;
      };
      const A = sortSlabs(free, i => hallKey[i][0], i => hallKey[i][1]);
      const B = sortSlabs(still, i => pitRaw[i * 4 + 1], phi);
      A.forEach((to, n) => copy(to, B[n]));
    }

    // Общая задержка для ряда: кресла едут целиком, а не рассыпаются.
    const rowSeed = Float32Array.from(hallKey, k => clamp01((k[0] - .3) / 1.5));
    /* Порода поднимается снизу вверх и ложится в документы: слева направо, без перемешивания сторон. */
    const tech = new Float32Array(N * 4), riseSeed = new Float32Array(N);
    {
      const fixed = [], cars = [];
      for (let i = 0; i < N; i++) (pit[i * 4 + 3] >= 1.999 ? cars : fixed).push(i);
      const spare = new Set(); while (spare.size < cars.length) spare.add(Math.floor(rnd() * N));
      const rest = []; for (let i = 0; i < N; i++) if (!spare.has(i)) rest.push(i);
      const strips = (list, d) => {
        list.sort((x, y) => d[x * 4] - d[y * 4]);
        const out = [];
        for (let k = 0; k < 40; k++) out.push(...list.slice(Math.floor(k * list.length / 40), Math.floor((k + 1) * list.length / 40)).sort((x, y) => d[x * 4 + 1] - d[y * 4 + 1]));
        return out;
      };
      const put = (to, from) => { for (let c = 0; c < 4; c++) tech[to * 4 + c] = techRaw[from * 4 + c]; };
      const A = strips(fixed, pit), B = strips(rest, techRaw);
      A.forEach((to, n) => { put(to, B[n]); riseSeed[to] = clamp01((pit[to * 4 + 1] + 1.2) / 1.8); });
      [...spare].forEach((from, n) => { put(cars[n], from); riseSeed[cars[n]] = .5; });
    }
    stops.push(...[cabin, hall, pit, tech].map(buffer));
    rowSeeds = buffer(rowSeed); riseSeeds = buffer(riseSeed);
    ready = true;
  }

  const cloud = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const a = rnd() * TAU, h = rnd() * 2 - 1, r = 2 + rnd() * 3, q = Math.sqrt(1 - h * h);
    cloud.set([r * q * Math.cos(a), r * h, r * q * Math.sin(a), 0], i * 4);
  }

  /* Шейдеры */
  const vs = `
    attribute vec4 a, b; attribute float seed;
    uniform mat4 mvp; uniform vec4 pose[8]; uniform vec2 shift, face, area, cursor; uniform float hover;
    uniform float t, time, dpr, fly, stagger, fade, unit, reach, pulse, pulseOn, veil; uniform mediump float halo;
    varying float g, al;
    vec3 place(vec4 q) {
      int n = int(floor(q.w * .5 + .001));
      if (n == 0) return q.xyz;
      vec4 m = pose[n]; float c = cos(m.w), s = sin(m.w);
      return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + m.xyz;
    }
    float glow(vec4 q) { return q.w - 2. * floor(q.w * .5 + .001); }
    void main() {
      float k = clamp(t * (1. + stagger) - seed * stagger, 0., 1.);
      k = k * k * k * (k * (k * 6. - 15.) + 10.);
      vec3 p = mix(place(a), place(b), k);
      float f = sin(k * 3.14159), ph = seed * 41.;
      p += f * fly * vec3(sin(ph + p.y * 2.), cos(ph * 1.3 + p.x * 2.), sin(ph * 1.7 + p.z * 2.));
      p += .003 * vec3(sin(time * 1.3 + ph), cos(time * 1.1 + ph * 2.), sin(time + ph * 3.));
      gl_Position = mvp * vec4(p, 1.);
      float w = gl_Position.w;
      gl_Position.xy += shift * w;
      g = mix(glow(a), glow(b), k) + f * min(fly, .4) * .5;
      if (hover > .01 && w > .05) {
        vec2 off = gl_Position.xy / w * area - cursor; float m = length(off), near = hover * exp(-m * m / (5200. * unit * unit));
        vec2 dir = off / max(m, 1.);
        off += (dir * (5. + 15. * seed) + vec2(-dir.y, dir.x) * 7. * sin(time * 2. + ph)) * unit * near;
        gl_Position.xy = (off + cursor) / area * w;
        g += near * .5;
      }
      float hit = pulseOn * step(.8, glow(b)) * exp(-pow((p.x - pulse) * 5., 2.));
      g += hit * 1.3;
      float back = mix(1., .14 + .86 * smoothstep(-.35, .55, dot(p.xz, face)), fade);
      g *= mix(1., back, .7);
      al = back * smoothstep(.04, .3, w) * clamp(1.35 - w * .14 / reach, .22, 1.);
      al *= mix(1., .07 + .93 * smoothstep(-.3, -.1, gl_Position.x / max(w, .05)), veil);
      gl_PointSize = dpr * unit * mix(1.5 + g * 1.1, 13. * step(.7, g), halo) * clamp(4.2 * reach / max(w, .05), .5, 2.5);
    }`;
  const fs = `
    precision mediump float; varying float g, al; uniform mediump float halo;
    void main() {
      float r = length(gl_PointCoord - .5), v = smoothstep(.5, .12, r) * al * (.55 + g * .4);
      if (halo > .5) { if (g < .7) discard; v = pow(max(0., 1. - r * 2.), 2.) * .03 * al; }
      vec3 c = mix(vec3(.80, .79, .74), vec3(1., .64, .15), clamp(g * 1.5, 0., 1.));
      gl_FragColor = vec4(c * v, halo > .5 ? 0. : v * .6);
    }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); root.classList.remove("fly"); return; }
  gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const buffer = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const stops = [buffer(terminal)], cloudBuf = buffer(cloud);
  const seeds = buffer(Float32Array.from({ length: N }, rnd)), pickBuf = gl.createBuffer(); let pickCount = 0;
  const bind = (name, buf, n) => { const l = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); };
  const U = {}; for (const n of ["mvp", "pose", "shift", "t", "time", "dpr", "fly", "stagger", "fade", "unit", "halo", "reach", "pulse", "pulseOn", "veil", "face", "area", "cursor", "hover"]) U[n] = gl.getUniformLocation(prog, n);

  let rowSeeds, riseSeeds;

  /* Камера */
  const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
  const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const TAN = Math.tan(Math.PI / 9);
  function matrix(eye, target, aspect) {
    const z = norm(sub(eye, target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), n = .02, f = 40, s = 1 / TAN;
    const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
    const p = [s / aspect, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let q = 0; for (let k = 0; k < 4; k++) q += p[k * 4 + r] * v[c * 4 + k]; o[c * 4 + r] = q; }
    return o;
  }
  const SCREEN = { x: .36, y0: -.3, y1: .92, z: y => .8 - (y - .3) * .06 };
  // Сколько прокрутки (в условных экранах) занимает каждый участок пути. Чтобы ускорить участок, уменьшите число.
  const PACE = [
    [.06, .35], [.2, .9], [.315, .7], [.43, .7], [.51, .4], [.6, .7], [.7, .7], [.79, .65],
    [.835, .4], [.955, .6], [1, .25], [1.09, .6], [1.12, .1], [1.225, .6], [1.27, .4]
  ];
  const WAY = PACE.reduce((s, x) => s + x[1], 0);
  const toPath = f => { // доля прокрутки -> место на пути
    let left = f * WAY, p = 0;
    for (const [end, len] of PACE) { if (left <= len) return p + (end - p) * left / len; left -= len; p = end; }
    return p;
  };
  const toScroll = q => { // место на пути -> доля прокрутки
    let sum = 0, p = 0;
    for (const [end, len] of PACE) { if (q <= end) return (sum + len * (q - p) / (end - p)) / WAY; sum += len; p = end; }
    return 1;
  };
  const CARD = { c: [1.2, .06, .1], u: [Math.cos(.45), 0, Math.sin(.45)], n: [-Math.sin(.45), 0, Math.cos(.45)] };
  const cardAt = (u, v) => [CARD.c[0] + CARD.u[0] * u, CARD.c[1] + v, CARD.c[2] + CARD.u[2] * u];
  const rideK = p => .05 + .8 * ss(.84, .955, p);
  function camera(p, aspect) {
    const narrow = aspect < .85, far = narrow ? 1.75 : Math.max(1, 1.45 / aspect);
    const d = Math.max(1.22 / (2 * TAN * (narrow ? .52 : .74)), .72 / (2 * TAN * aspect * .72));
    const ride = k => { const e = road(k, 0), q = road(k + .06, 0); return { eye: [e[0], e[1] + .2, e[2]], tgt: [q[0], q[1] + .06, q[2]] }; };
    const r = ready ? ride(rideK(p)) : { eye: [0, 0, 1], tgt: [0, 0, 0] };
    const sx = narrow ? 0 : 1, up = narrow ? .34 : 0;
    const wide = clamp(3.6 / (2 * TAN * aspect * .95), 4.6, 8.6);
    const dc = Math.max(.8 / (2 * TAN * (narrow ? .37 : .66)), .84 / (2 * TAN * aspect * .92)), front = CARD.c.map((v, n) => v + CARD.n[n] * dc);
    const K = [
      [0, [.75, .55, 4.7 * (narrow ? 1.45 : far)], [0, .12, 0], .36 * sx, up],
      [.06, [.75, .55, 4.7 * (narrow ? 1.45 : far)], [0, .12, 0], .36 * sx, up],
      [.2, [0, .31, .8 + d], [0, .31, .8], .3 * sx, narrow ? .28 : 0],
      [.315, [0, .31, .8 + d], [0, .31, .8], .3 * sx, narrow ? .28 : 0],
      [.375, [.1, .2, 1.05], [.1, .18, 0], 0, 0],
      [.43, [0, .1, 1.1], [0, -.06, -4], 0, 0],
      [.51, [0, .1, -3.2], [0, -.06, -8], 0, 0],
      [.6, [.15, 1.35 * far, 4.5 * far], [0, -.05, .1], .26 * sx, up],
      [.7, [-.15, 1.35 * far, 4.5 * far], [0, -.05, .1], .26 * sx, up],
      [.79, [.9, 2.5 * far, 4.2 * far], [0, -.05, 0], .31 * sx, up],
      [.82, [1.1, 2.4 * far, 4.1 * far], [0, -.05, 0], .31 * sx, up],
      [.855, r.eye, r.tgt, 0, 0],
      [.94, r.eye, r.tgt, 0, 0],
      [.975, [1.5, 1.9 * far, 4.6 * far], [0, -.1, 0], 0, up],
      [1, [1.5, 1.9 * far, 4.6 * far], [0, -.1, 0], 0, up],
      [1.09, [0, .3, wide], [-.05, .02, 0], 0, narrow ? .12 : .04],
      [1.12, [0, .3, wide], [-.05, .02, 0], 0, narrow ? .12 : .04],
      [1.155, [-1.75, .28, 1.75], [-.95, .02, .1], 0, narrow ? .1 : 0],
      [1.185, [-.35, .36, 1.6], [.25, .05, .1], 0, narrow ? .1 : 0, true],
      [1.225, front, CARD.c, .29 * sx, narrow ? .43 : 0],
      [1.3, front, CARD.c, .29 * sx, narrow ? .43 : 0]
    ];
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const [A, B] = [K[i], K[i + 1]], k = B[5] ? clamp((p - A[0]) / (B[0] - A[0])) : ss(A[0], B[0], p);
    return { eye: mix3(A[1], B[1], k), tgt: mix3(A[2], B[2], k), ox: mix(A[3], B[3], k), oy: mix(A[4], B[4], k) };
  }
  // Какая фигура сейчас: 0 терминал, 1 салон, 2 зал, 3 карьер.
  const stageAt = p => p < .45 ? ss(.335, .42, p) : p < .65 ? 1 + clamp((p - .5) / .1) : p < .9 ? 2 + clamp((p - .705) / .085) : 3 + clamp((p - 1) / .085);

  /* Техника */
  const poses = new Float32Array(32);
  function machines(sec, p) {
    const put = (n, k, lane, turn) => {
      const [x, y, z] = road(k, lane), [x0, , z0] = road(k - .004, lane), [x1, , z1] = road(k + .004, lane);
      poses.set([x, y, z, Math.atan2(-(z1 - z0), x1 - x0) + turn], n * 4);
    };
    put(1, rideK(p) + .1, 0, 0); // ведёт камеру
    [.2, .66].forEach((phase, n) => {
      const u = (sec / 56 + phase) % 1, turn = Math.PI * (ss(.47, .53, u) + ss(.97, 1.03, u) + (u < .03 ? 1 + ss(.97, 1.03, u + 1) : 0));
      put(n + 2, .04 + .92 * clamp((1 - Math.abs(2 * u - 1)) * 1.14 - .07), .075 * Math.cos(turn), turn);
    });
    const c = (sec / 9) % 1;
    poses.set([...DIGGER, 1.7 - 1.87 * (ss(.2, .42, c) - ss(.62, .88, c))], 16);
    for (let n = 0; n < 3; n++) { const d = (sec / 5.5 + n * .37) % 1; poses.set([0, .07 - .16 * (ss(0, .72, d) - ss(.76, 1, d)), 0, 0], (5 + n) * 4); }
  }

  /* Кресла */
  const chosen = new Set(), pickedText = document.getElementById("fl-picked");
  function refreshSeats() {
    const pts = [];
    for (const s of chosen) {
      const q = seats[s];
      for (const list of [q.seg, q.base]) for (let k = 1; k < list.length; k++) for (let i = 0; i < 26; i++) {
        const f = i / 26, l = list[k - 1].map((v, c) => v + (list[k][c] - v) * f);
        pts.push(...q.at(...l), 1);
      }
    }
    pickCount = pts.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, pickBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
    const list = [...chosen].map(s => seats[s]).sort((x, y) => x.row - y.row || x.num - y.num);
    const rows = {}; list.forEach(s => (rows[s.row] = rows[s.row] || []).push(s.num));
    pickedText.textContent = Object.entries(rows).map(([r, n]) => `Ряд ${r}: ${n.join(", ")}`).join(" · ");
  }
  document.getElementById("fl-auto").addEventListener("click", () => {
    chosen.clear();
    seats.map((s, i) => [Math.abs(s.center[0]), i, s.row]).filter(x => x[2] === 5).sort((x, y) => x[0] - y[0]).slice(0, 3).forEach(x => chosen.add(x[1]));
    refreshSeats();
  });
  let M = null, cam = { ox: 0, oy: 0 }, W = 1, H = 1, dpr = 1, prog01 = 0;
  const project = ([x, y, z]) => {
    const w = M[3] * x + M[7] * y + M[11] * z + M[15], cx = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w + cam.ox, cy = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w + cam.oy;
    return [(cx + 1) / 2 * W, (1 - cy) / 2 * H];
  };
  const inHall = () => prog01 > .59 && prog01 < .706;
  const nearSeat = e => {
    if (!inHall()) return -1;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, bd = e.pointerType === "touch" ? 20 : 14;
    seats.forEach((s, i) => { const q = project(s.center), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  canvas.addEventListener("click", e => { const s = nearSeat(e); if (s < 0) return; chosen.has(s) ? chosen.delete(s) : chosen.add(s); refreshSeats(); });
  let px = 0, py = 0, mx = 0, my = 0;
  addEventListener("pointermove", e => {
    if (e.pointerType !== "touch") { px = e.clientX / W - .5; py = e.clientY / H - .5; }
    if (flying) canvas.style.cursor = nearSeat(e) >= 0 ? "pointer" : "";
  });

  /* Экран терминала */
  const kiosk = document.getElementById("fl-kiosk");
  const trips = [
    { to: "Сочи", code: "DP 412", time: "14:35", gate: "12", seat: "14C", board: "13:55" },
    { to: "Калининград", code: "DP 6520", time: "15:20", gate: "18", seat: "21A", board: "14:40" },
    { to: "Казань", code: "DP 228", time: "16:05", gate: "7", seat: "9F", board: "15:25" }
  ];
  const note = "<small>Демо, данные вымышлены</small>";
  const facts = o => `<dl>${Object.entries(o).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  function show(html, next, focus) {
    kiosk.innerHTML = html + note;
    const go = kiosk.querySelector(".go");
    if (go) { go.addEventListener("click", next); }
    if (focus) kiosk.querySelector("button").focus({ preventScroll: true });
  }
  function home(focus) {
    show(`<h3>Куда летите?</h3><p>Выберите рейс</p><div class="list">${trips.map((f, i) => `<button type="button" class="fl-trip" data-i="${i}"><time>${f.time}</time><b>${f.to}</b><span>${f.code}, выход ${f.gate}</span></button>`).join("")}</div>`, null, focus);
    kiosk.querySelectorAll(".fl-trip").forEach(b => b.addEventListener("click", () => trip(trips[b.dataset.i])));
  }
  const trip = f => show(`<h3>Москва — ${f.to}</h3><p>Регистрация открыта</p>${facts({ "Рейс": f.code, "Вылет": f.time, "Выход": f.gate, "Посадка": f.board })}<button type="button" class="go">Пройти регистрацию</button>`, () => pass(f), true);
  const pass = f => show(`<h3>Посадочный талон готов</h3><p>Хорошего полёта!</p>${facts({ "Рейс": f.code, "Место": f.seat, "Выход": f.gate, "Посадка": f.board })}<button type="button" class="go ghost">Начать заново</button>`, () => home(true), true);
  home(false);

  /* Карточка ответа: настоящий интерфейс поверх карточки из точек */
  const answer = document.getElementById("fl-answer");
  const wiki = [
    { tab: "Акт сверки", q: "Когда клиенту отправляют акт сверки?", a: "До 10 числа следующего месяца. Отправляет бухгалтер через ЭДО.", src: "Учётная политика, п. 6.3", text: "Акт сверки направляют контрагенту <mark>до 10 числа месяца, следующего за отчётным</mark>. <mark>Отправляет бухгалтер через ЭДО</mark>." },
    { tab: "Возврат", q: "Как оформить возврат товара?", a: "Создайте обращение «Возврат» в карточке клиента и приложите фото товара.", src: "Инструкция отдела продаж", text: "Менеджер <mark>создаёт обращение с типом «Возврат» в карточке клиента</mark> и <mark>прикладывает фотографии товара</mark>." },
    { tab: "Скидка", q: "Кто утверждает скидку больше 15%?", a: "До 25% — руководитель отдела продаж, больше 25% — коммерческий директор.", src: "Положение о ценах, п. 3.1", text: "Скидки <mark>от 15% до 25% утверждает руководитель отдела продаж</mark>, <mark>свыше 25% — коммерческий директор</mark>." }
  ];
  let askedAt = -1e6, askTimer;
  answer.innerHTML = `<div class="asks">${wiki.map((w, n) => `<button type="button" data-n="${n}" aria-pressed="${n === 0}">${w.tab}</button>`).join("")}</div><div class="reply" aria-live="polite"></div><small>Демо, данные вымышлены</small>`;
  const reply = answer.querySelector(".reply");
  const tell = w => { reply.innerHTML = `<h3>${w.q}</h3><p>${w.a}</p><blockquote><cite>${w.src}</cite>${w.text}</blockquote>`; reply.classList.remove("wait"); };
  tell(wiki[0]);
  answer.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    answer.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    askedAt = performance.now(); reply.classList.add("wait");
    clearTimeout(askTimer); askTimer = setTimeout(() => tell(wiki[b.dataset.n]), 650);
  }));

  /* Подписи, главы, кадр */
  const caps = [...document.querySelectorAll(".fl-cap")].map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
  const reveal = (el, o) => { el.style.opacity = o; el.style.visibility = o > .02 ? "visible" : "hidden"; el.style.pointerEvents = o > .6 ? "auto" : "none"; };
  const chapters = [...document.querySelectorAll(".fl-chapters button")], hint = document.getElementById("fl-hint");
  const scrollTop = p => toScroll(p) * (flight.offsetHeight - H);
  chapters.forEach(b => b.addEventListener("click", () => dialog.scrollTo({ top: scrollTop(+b.dataset.go), behavior: "smooth" })));
  function size() {
    const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return;
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
  }
  const watch = new ResizeObserver(size); watch.observe(hero); watch.observe(view); size();
  let heroSeen = true; new IntersectionObserver(([e]) => { heroSeen = e.isIntersecting; }).observe(hero);

  /* Кейсы на первом экране */
  const CASES = [{ stop: -1, p: 1.1 }, { stop: 0, p: 0 }, { stop: 2, p: .65 }, { stop: 3, p: .81 }]; // Техностар, терминал, зал, карьер
  const heroTech = buffer(techRaw), heroStop = n => CASES[n].stop < 0 ? heroTech : stops[CASES[n].stop];
  const heroTabs = [...document.querySelectorAll(".fl-tab")];
  let hFrom = 0, hTo = 0, hAt = -1e6, hCam = null;
  function heroCam() {
    const aspect = W / H, narrow = aspect < .85, q = camera(CASES[hTo].p, aspect), k = narrow ? [1.12, 1.12, 1.25, 1.2][hTo] : [1.3, 1.14, 1.2, 1.16][hTo];
    const want = { eye: q.eye.map(v => v * k), tgt: q.tgt, ox: narrow ? 0 : [.43, .36, .42, .44][hTo], oy: narrow ? .43 : [.06, .08, .02, .02][hTo] };
    if (!hCam) hCam = want;
    const e = .045;
    hCam = { eye: mix3(hCam.eye, want.eye, e), tgt: mix3(hCam.tgt, want.tgt, e), ox: mix(hCam.ox, want.ox, e), oy: mix(hCam.oy, want.oy, e) };
    return { ...hCam };
  }
  // Сама сменяется раз в семь секунд. Ждёт, пока курсор или фокус на панели, и останавливается после выбора.
  const HOLD = 7000, bar = hero.querySelector(".fl-bar"), pause = document.getElementById("fl-pause");
  let auto = true, held = 0, hTime = 0;
  function setAuto(on) {
    auto = on; hTime = 0;
    pause.textContent = on ? "Пауза" : "Продолжить";
    pause.setAttribute("aria-label", on ? "Остановить смену проектов" : "Продолжить смену проектов");
    if (!on) heroTabs.forEach(b => b.style.removeProperty("--p"));
  }
  function tick(dt) {
    if (!auto || document.hidden) return;
    if (!held && !orbit.grab && !bar.querySelector(":focus-visible")) hTime += dt;
    heroTabs[hTo].style.setProperty("--p", Math.min(hTime / HOLD, 1));
    if (hTime >= HOLD) choose((hTo + 1) % CASES.length);
  }
  pause.addEventListener("click", () => setAuto(!auto));
  bar.addEventListener("pointerenter", e => { held = e.pointerType === "mouse"; });
  bar.addEventListener("pointerleave", () => { held = 0; });

  // Модель крутится мышью, пальцем или стрелками. Двойной щелчок возвращает исходный вид.
  const stage = hero.querySelector(".fl-stage"), tip = hero.querySelector(".fl-drag");
  const orbit = { yaw: 0, pitch: 0, vy: 0, vp: 0, grab: null, home: false };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 };
  function turnHome() { orbit.home = true; orbit.vy = orbit.vp = 0; orbit.yaw -= TAU * Math.round(orbit.yaw / TAU); }
  function turned() { orbit.home = false; hTime = 0; tip.classList.add("is-off"); }
  function track(e) {
    const r = hero.getBoundingClientRect();
    pointer.tx = e.clientX - r.left - W / 2; pointer.ty = H / 2 - (e.clientY - r.top);
    if (pointer.on < .02) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
  }
  hero.addEventListener("pointermove", e => {
    if (flying || e.pointerType !== "mouse") return;
    track(e); pointer.want = e.target.closest(".fl-copy a, .fl-bar") ? 0 : 1;
  });
  hero.addEventListener("pointerleave", () => { pointer.want = 0; });
  stage.addEventListener("pointerdown", e => {
    if (flying || e.button || !e.isPrimary) return;
    orbit.grab = [e.clientX, e.clientY]; orbit.vy = orbit.vp = 0; stage.setPointerCapture(e.pointerId); stage.classList.add("is-grabbed");
    track(e); pointer.want = 1;
  });
  stage.addEventListener("pointermove", e => {
    if (!orbit.grab || !e.isPrimary) return;
    const dx = e.clientX - orbit.grab[0], dy = e.clientY - orbit.grab[1];
    if (!dx && !dy) return;
    orbit.grab = [e.clientX, e.clientY]; track(e); turned();
    orbit.vy = -dx * .007; orbit.vp = dy * .0035; orbit.yaw += orbit.vy; orbit.pitch += orbit.vp;
  });
  for (const ev of ["pointerup", "pointercancel"]) stage.addEventListener(ev, e => {
    if (!orbit.grab) return;
    orbit.grab = null; stage.classList.remove("is-grabbed"); hTime = 0;
    if (e.pointerType !== "mouse") pointer.want = 0;
  });
  stage.addEventListener("dblclick", turnHome);
  stage.addEventListener("keydown", e => {
    const step = { ArrowLeft: [.035, 0], ArrowRight: [-.035, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key];
    if (!step) return;
    e.preventDefault(); turned(); orbit.vy = step[0]; orbit.vp = step[1];
  });
  function turn(dt) {
    const slow = Math.exp(-dt / 260);
    if (!orbit.grab) {
      orbit.yaw += orbit.vy; orbit.pitch += orbit.vp; orbit.vy *= slow; orbit.vp *= slow;
      if (orbit.home) { const b = Math.exp(-dt / 220); orbit.yaw *= b; orbit.pitch *= b; }
    }
    const d = sub(cam.eye, cam.tgt), r = Math.hypot(...d), tilt = Math.asin(d[1] / r), a = Math.atan2(d[0], d[2]) + orbit.yaw;
    const up = clamp(tilt + orbit.pitch, -.35, Math.max(.95, tilt)); orbit.pitch = up - tilt;
    const far = r * (1 + .22 * Math.abs(orbit.pitch) + .1 * (1 - Math.cos(orbit.yaw)));
    cam.eye = [cam.tgt[0] + far * Math.cos(up) * Math.sin(a), cam.tgt[1] + far * Math.sin(up), cam.tgt[2] + far * Math.cos(up) * Math.cos(a)];
    const q = 1 - Math.exp(-dt / 70);
    pointer.x += (pointer.tx - pointer.x) * q; pointer.y += (pointer.ty - pointer.y) * q; pointer.on += (pointer.want - pointer.on) * q;
  }
  (window.requestIdleCallback || (g => setTimeout(g, 1500)))(() => setTimeout(prepare, 2600));
  function choose(n) {
    hTime = 0; heroTabs[hTo].style.removeProperty("--p");
    if (n === hTo) return;
    prepare();
    turnHome();
    hFrom = hTo; hTo = n; hAt = performance.now();
    heroTabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  }
  heroTabs.forEach((b, n) => {
    b.addEventListener("click", () => { setAuto(false); choose(n); });
    b.addEventListener("pointerenter", prepare, { once: true });
  });

  /* Запуск и выход */
  let flying = false, target = null, lean = 0, leanTo = 0;
  function start() {
    if (flying) return;
    launch.disabled = true; launch.textContent = "Готовлю полёт…";
    requestAnimationFrame(() => setTimeout(() => {
      prepare();
      launch.disabled = false; launch.textContent = launchText;
      flying = true; cur = 0; leanTo = 0; target = null;
      choose(1); hFrom = 1; hAt = -1e6; hCam = null;
      orbit.yaw = orbit.pitch = orbit.vy = orbit.vp = 0; orbit.grab = null; pointer.want = pointer.on = 0;
      root.classList.add("fl-open");
      view.prepend(canvas); dialog.showModal(); dialog.scrollTop = 0; dialog.focus({ preventScroll: true });
      history.pushState({ flight: true }, "");
      size();
    }));
  }
  // «Назад» в браузере тоже закрывает пролёт, поэтому выход идёт через историю.
  function leave(to) {
    if (!flying) return;
    target = to || null;
    if (history.state && history.state.flight) history.back(); else finish();
  }
  function finish() {
    if (!flying) return;
    flying = false; prog01 = 0; cur = 0; choose(0);
    if (dialog.open) dialog.close();
    root.classList.remove("fl-open");
    hero.querySelector(".fl-stage").prepend(canvas); canvas.style.cursor = ""; size();
    if (!target) { launch.focus({ preventScroll: true }); return; }
    // Браузер после history.back() восстанавливает прокрутку, поэтому переходим чуть позже.
    const place = document.querySelector(target);
    setTimeout(() => { place.tabIndex = -1; place.focus({ preventScroll: true }); place.scrollIntoView({ behavior: "instant" }); }, 120);
  }
  const launchText = launch.textContent;
  launch.addEventListener("click", start);
  for (const [ev, v] of [["pointerenter", 1], ["pointerleave", 0], ["focus", 1], ["blur", 0]]) launch.addEventListener(ev, () => { leanTo = v; });
  document.getElementById("fl-close").addEventListener("click", () => leave());
  document.getElementById("fl-case").addEventListener("click", e => { e.preventDefault(); leave("#technostar"); });
  dialog.addEventListener("cancel", e => { e.preventDefault(); leave(); });
  dialog.addEventListener("close", () => { if (flying) leave(); });
  addEventListener("popstate", finish);

  const born = performance.now(); let cur = 0, last = born;
  function frame(now) {
    requestAnimationFrame(frame);
    if (gl.isContextLost() || !(flying || heroSeen)) { last = now; return; }
    const dt = Math.min(now - last, 60); last = now;
    const want = flying ? toPath(clamp(dialog.scrollTop / Math.max(flight.offsetHeight - H, 1))) : 0;
    cur += (want - cur) * (1 - Math.exp(-dt / 130));
    const p = prog01 = cur, sec = now * .001;
    mx += (px - mx) * .05; my += (py - my) * .05;
    cam = flying ? camera(p, W / H) : heroCam();
    const calm = 1 - ss(.15, .2, p) * (1 - ss(.31, .35, p)) - ss(1.17, 1.21, p);
    lean += (leanTo - lean) * .06;
    if (p < .06) { // спокойный терминал: покачивается, к кнопке подаётся вперёд
      const idle = 1 - ss(.02, .06, p), a = Math.sin(now * .00035) * .3 * idle, [ex, ey, ez] = cam.eye, z = ez * (1 - .16 * lean * idle);
      cam.eye = [ex * Math.cos(a) + z * Math.sin(a), ey, z * Math.cos(a) - ex * Math.sin(a)];
    }
    if (!flying) turn(dt);
    const eye = [cam.eye[0] + mx * .35 * calm, cam.eye[1] - my * .22 * calm, cam.eye[2]];
    M = matrix(eye, cam.tgt, W / H);
    const s = stageAt(p), i = Math.min(Math.floor(s), 3), t = s - i, intro = clamp((now - born) / 2100);
    if (ready) machines(sec, p);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const still = !flying, hk = still ? clamp((now - hAt) / 1900) : 0;
    const opening = still && intro < 1 && hTo === 0 && hFrom === 0;
    bind("a", opening ? cloudBuf : still ? heroStop(hFrom) : stops[i], 4);
    bind("b", still ? heroStop(hTo) : stops[i + 1], 4);
    bind("seed", opening || still || i === 0 ? seeds : i === 3 ? riseSeeds : rowSeeds, 1);
    gl.uniformMatrix4fv(U.mvp, false, M); gl.uniform4fv(U.pose, poses); gl.uniform2f(U.shift, cam.ox, cam.oy);
    gl.uniform2f(U.face, flying ? 0 : Math.sin(orbit.yaw), flying ? 1 : Math.cos(orbit.yaw)); gl.uniform2f(U.area, W / 2, H / 2);
    gl.uniform2f(U.cursor, pointer.x, pointer.y); gl.uniform1f(U.hover, flying ? 0 : pointer.on);
    gl.uniform1f(U.t, opening ? intro : still ? hk : t); gl.uniform1f(U.time, sec); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.veil, W > 832 ? ss(1.18, 1.215, p) : 0); gl.uniform1f(U.unit, H / 800); const asked = (now - askedAt) / 750, replay = asked < 1;
    gl.uniform1f(U.pulse, still ? -1.9 + (now % 4600) / 1500 * 2.9 : replay ? -1.7 + asked * 2.6 : -1.9 + 2.9 * clamp((p - 1.11) / .095)); gl.uniform1f(U.pulseOn, still ? (hTo === 0 && hk === 1 && !opening && now % 4600 < 1500 ? 1 : 0) : s > 3.9 && (replay || p < 1.215) ? 1 : 0);
    gl.uniform1f(U.reach, W / H < .85 ? 1.7 : still && hTo !== 1 ? 1.3 : 1);
    gl.uniform1f(U.fly, opening || still ? .4 : [.5, 0, .03, .1][i]); gl.uniform1f(U.stagger, opening || still ? .55 : [.6, .7, .5, .6][i]); gl.uniform1f(U.fade, still ? mix(hFrom === 1 ? 1 : 0, hTo === 1 ? 1 : 0, opening ? 0 : hk) : s < 1 ? 1 - t : 0);
    for (const h of [1, 0]) { gl.uniform1f(U.halo, h); gl.drawArrays(gl.POINTS, 0, N); }
    if (!flying) { tick(dt); return; }
    const seatsOn = ss(.585, .605, p) * (1 - ss(.7, .715, p));
    if (pickCount && seatsOn > .5) {
      bind("a", pickBuf, 4); bind("b", pickBuf, 4);
      const l = gl.getAttribLocation(prog, "seed"); gl.disableVertexAttribArray(l); gl.vertexAttrib1f(l, .5);
      gl.uniform1f(U.t, 0); gl.uniform1f(U.fly, 0);
      for (const h of [1, 0]) { gl.uniform1f(U.halo, h); gl.drawArrays(gl.POINTS, 0, pickCount); }
    }
    for (const c of caps) reveal(c.el, ss(c.a, c.a + .02, p) * (1 - ss(c.b - .02, c.b, p)));
    const on = ss(.195, .22, p) * (1 - ss(.305, .325, p)); reveal(kiosk, on);
    if (on > .02) {
      const a = project([-SCREEN.x, SCREEN.y1, SCREEN.z(SCREEN.y1)]), b = project([SCREEN.x, SCREEN.y0, SCREEN.z(SCREEN.y0)]);
      const c = project([-SCREEN.x, SCREEN.y0, SCREEN.z(SCREEN.y0)]), x0 = Math.max(a[0], c[0]), k = (b[1] - a[1]) / 610;
      kiosk.style.transform = `translate(${x0}px, ${a[1]}px) scale(${(b[0] - x0) / 360}, ${k})`;
    }
    const open = ss(1.212, 1.235, p); reveal(answer, open);
    if (open > .02) {
      const a = project(cardAt(-.42, .4)), b = project(cardAt(.42, -.4));
      answer.style.transform = `translate(${a[0]}px, ${a[1]}px) scale(${(b[0] - a[0]) / 420}, ${(b[1] - a[1]) / 400})`;
    }
    hint.style.opacity = p < .05 ? 1 : 0;
    const ch = p < .45 ? 0 : p < .72 ? 1 : p < 1.02 ? 2 : 3;
    chapters.forEach((b, n) => b.setAttribute("aria-current", String(n === ch && p > .1)));
  }
  requestAnimationFrame(frame);
})();
