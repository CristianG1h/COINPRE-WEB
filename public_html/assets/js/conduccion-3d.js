/* COINPRE · Modelos de enseñanza aproximados a partir de las fotografías del CEA.
   Geometría paramétrica en metros. Eje X de frente a cola, Y vertical, Z transversal.
   Solo se genera un vehículo por sesión del visor. */
(() => {
  'use strict';
  const PI = Math.PI,
    TAU = 2 * PI;
  const { cos, sin, sqrt, abs, min, max, pow } = Math;
  const sides = [-1, 1];
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, lo, hi) => max(lo, min(hi, x));

  // Interpolación cúbica acotada de los perfiles de carrocería.
  function profile(stations) {
    return (x) => {
      const end = stations.length - 1;
      if (x <= stations[0][0]) return stations[0][1];
      if (x >= stations[end][0]) return stations[end][1];
      let idx = 0;
      while (stations[idx + 1][0] < x) idx++;
      const [x0, y0] = stations[idx],
        [x1, y1] = stations[idx + 1];
      const slope = (i) => {
        const [ax, ay] = stations[max(0, i - 1)],
          [bx, by] = stations[min(end, i + 1)];
        return (by - ay) / (bx - ax);
      };
      const d = x1 - x0,
        t = (x - x0) / d;
      return clamp(
        lerp(y0, y1, t * t * (3 - 2 * t)) + d * t * (1 - t) * ((1 - t) * slope(idx) - t * slope(idx + 1)),
        min(y0, y1),
        max(y0, y1)
      );
    };
  }

  function buildVehicle(T, version, refresh) {
    const root = new T.Group();
    const bike = version === 'moto',
      city = version === 'city';
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const material = (color, metalness = 0.08, roughness = 0.42, extra = {}) =>
      new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    const white = material(0xe4e7e9, 0.28, 0.205);
    const pearl = material(0xd4dce5, 0.22, 0.34);
    const dark = material(0x121a24, 0.42, 0.3);
    const trim = material(0x1b2128, 0.05, 0.62);
    const black = material(0x090e14, 0.05, 0.74);
    const tyre = material(0x171b20, 0, 0.81);
    const glass = material(0x23364a, 0.38, 0.115);
    const glazing = (opacity) =>
      material(0x213543, 0.44, 0.12, {
        transparent: true,
        opacity,
        depthWrite: false,
        forceSinglePass: true,
      });
    const lens = material(0x9ab2c9, 0.66, 0.13);
    const chrome = material(0xcdd6de, 0.86, 0.21);
    const satin = material(0x87909a, 0.76, 0.34);
    const iron = material(0x3e4750, 0.72, 0.37);
    const gold = material(0xc08a3d, 0.73, 0.27);
    const red = material(0xb90d22, 0.28, 0.2, { emissive: 0x400006 });
    const led = material(0xeeffff, 0.25, 0.16, { emissive: 0xa9d9ff, emissiveIntensity: 0.85 });
    const yellow = material(0xffc206, 0.08, 0.32);
    const acid = material(0xe4ed46, 0.1, 0.32);
    const amber = material(0xff9711, 0.34, 0.2, { emissive: 0x572000 });
    function mesh(geo, mat, p = [0, 0, 0], rot = [0, 0, 0]) {
      const item = new T.Mesh(geo, mat);
      item.position.set(...p);
      item.rotation.set(...rot);
      root.add(item);
      return item;
    }
    function box(mat, p, size, r = 0, rot) {
      const geo = r ? new T.RoundedBoxGeometry(...size, 2, r) : new T.BoxGeometry(...size);
      return mesh(geo, mat, p, rot);
    }
    function oval(mat, p, size, rot) {
      const o = mesh(new T.SphereGeometry(1, 28, 16), mat, p, rot);
      o.scale.set(...size);
      return o;
    }
    function rod(mat, a, b, r, top = r, slices = 14) {
      const v = V(...b).sub(V(...a));
      const tube = mesh(new T.CylinderGeometry(top, r, v.length(), slices), mat);
      tube.quaternion.setFromUnitVectors(V(0, 1, 0), v.clone().normalize());
      tube.position.copy(V(...a).addScaledVector(v, 0.5));
      return tube;
    }
    function line(mat, pts, r = 0.005, closed = false) {
      const curve = new T.CatmullRomCurve3(
        pts.map((p) => V(...p)),
        closed
      );
      return mesh(new T.TubeGeometry(curve, max(12, pts.length * 4), r, 7, closed), mat);
    }
    function disc(mat, x, y, z, r, depth, slices = 48) {
      return mesh(new T.CylinderGeometry(r, r, depth, slices), mat, [x, y, z], [PI / 2, 0, 0]);
    }
    function ring(mat, x, y, z, r, thickness) {
      return mesh(new T.TorusGeometry(r, thickness, 8, 56), mat, [x, y, z]);
    }
    function surface(mat, nu, nv, point, flip = false) {
      const pos = [],
        idx = [],
        uv = [];
      for (let i = 0; i <= nu; i++)
        for (let j = 0; j <= nv; j++) {
          const u = i / nu,
            v = j / nv;
          pos.push(...point(u, v));
          uv.push(u, v);
          if (i < nu && j < nv) {
            const a = (nv + 1) * i + j,
              b = a + nv + 1;
            if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b);
            else idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      mat.side = T.DoubleSide;
      return mesh(g, mat);
    }
    // Superficie de revolución con el perfil de la goma, hombros y banda de rodadura.
    function wheel(x, y, z, radius, width, sign) {
      const rim = bike ? radius * 0.69 : radius * 0.637;
      const cross = [
        [-0.84, 0.595],
        [-0.94, 0.66],
        [-1, 0.77],
        [-0.97, 0.88],
        [-0.87, 0.946],
        [-0.7, 0.982],
        [-0.57, 0.99],
        [-0.51, 0.981],
        [-0.48, 0.995],
        [-0.25, 1],
        [-0.21, 0.987],
        [-0.16, 1],
        [0.16, 1],
        [0.21, 0.987],
        [0.25, 1],
        [0.48, 0.995],
        [0.51, 0.981],
        [0.57, 0.99],
        [0.7, 0.982],
        [0.87, 0.946],
        [0.97, 0.88],
        [1, 0.77],
        [0.94, 0.66],
        [0.84, 0.595],
        [-0.84, 0.595],
      ];
      surface(tyre, bike ? 120 : 80, cross.length - 1, (u, v) => {
        const [d, f] = cross[Math.round(v * (cross.length - 1))];
        const radiusAt = radius * f * (bike ? 1 - 0.048 * d * d : 1);
        return [x + cos(u * TAU) * radiusAt, y + sin(u * TAU) * radiusAt, z + (width * d) / 2];
      });
      // Ranuras diagonales de la banda de rodadura sobre el perfil curvo del neumático.
      if (bike) {
        for (const side of sides) {
          for (let i = 0; i < 44; i++) {
            surface(black, 5, 1, (u, v) => {
              const d = 0.085 + u * 0.68;
              const a = (TAU * (i + (side < 0 ? 0.5 : 0))) / 44 + 0.11 * u + 0.012 * v;
              const rr = radius * (1.004 - 0.048 * d * d - 0.043 * Math.pow(u, 4));
              return [x + rr * cos(a), y + rr * sin(a), z + (side * d * width) / 2];
            });
          }
        }
      }
      const metal = bike ? gold : chrome;
      for (const side of bike ? sides : [sign]) {
        const at = z + side * width * 0.46;
        ring(tyre, x, y, z + side * width * 0.493, radius * 0.81, 0.003);
        ring(metal, x, y, at, rim, 0.009);
        ring(metal, x, y, at - side * 0.005, rim - 0.012, 0.007);
        disc(iron, x, y, z + side * 0.013, bike ? 0.065 : 0.153, 0.02);
        disc(satin, x, y, z + side * 0.026, bike ? 0.063 : 0.146, 0.008);
        if (!bike) {
          disc(black, x, y, z, rim, 0.018);
          box(iron, [x + 0.112, y + 0.026, z + side * 0.033], [0.065, 0.14, 0.046], 0.018);
        }
        const spokes = bike ? 5 : city ? 5 : 6;
        for (let i = 0; i < spokes; i++) {
          for (const offset of [-1, 1]) {
            const a = (i * TAU) / spokes + 0.4 + offset * (bike ? 0.14 : 0.11);
            const b = a + offset * (bike ? 0.25 : 0.095);
            const near = bike ? 0.037 : 0.065,
              far = rim - 0.007;
            rod(
              metal,
              [x + near * cos(a), y + near * sin(a), at - side * 0.013],
              [x + far * cos(b), y + far * sin(b), at],
              bike ? 0.014 : 0.025,
              bike ? 0.009 : 0.018,
              6
            );
          }
        }
        disc(metal, x, y, at - side * 0.01, bike ? 0.044 : 0.077, 0.03);
        disc(dark, x, y, at + side * 0.01, bike ? 0.026 : 0.033, 0.012);
        if (!bike) {
          ring(satin, x, y, at + side * 0.016, 0.028, 0.003);
          disc(iron, x, y, at + side * 0.016, 0.019, 0.004, 24);
          ring(tyre, x, y, z + side * width * 0.484, radius * 0.877, 0.002);
        }
        for (let i = 0; i < 5; i++) {
          const angle = (i * TAU) / 5,
            r = bike ? 0.033 : 0.051;
          disc(iron, x + cos(angle) * r, y + sin(angle) * r, at + side * 0.006, 0.01, 0.01, 6);
        }
      }
      if (bike) {
        disc(gold, x, y, z, 0.045, 0.112);
        for (const side of sides) {
          ring(gold, x, y, z + width * side * 0.2, rim, 0.013);
          const at = z + side * 0.069;
          ring(satin, x, y, at, x < 0 ? 0.117 : 0.094, 0.013);
          disc(iron, x, y, at, 0.085, 0.008);
          for (let j = 0; j < 24; j++) {
            const r = x < 0 ? 0.119 : 0.094;
            disc(black, x + r * cos((j * PI) / 12), y + r * sin((j * PI) / 12), at + side * 0.012, 0.004, 0.003, 7);
          }
        }
      }
    }

    function textureCanvas(w, h) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const texture = new T.CanvasTexture(canvas);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 4;
      return [canvas.getContext('2d'), texture];
    }
    function labelTexture(text, color = '#006f67', size = 78) {
      const [ctx, txt] = textureCanvas(768, 110);
      ctx.fillStyle = color;
      ctx.font = '900 ' + size + 'px Arial,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 384, 58, 758);
      return new T.MeshBasicMaterial({ map: txt, transparent: true, depthWrite: false, toneMapped: false });
    }
    const teaching = labelTexture('ENSEÑANZA', '#009b83', 100);
    const [brand, texture] = textureCanvas(676, 158);
    const logoMat = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const image = new Image();
    image.onload = () => {
      brand.drawImage(image, 0, 0, 676, 158);
      texture.needsUpdate = true;
      refresh();
    };
    image.src = location.protocol === 'file:' ? localLogo : document.querySelector('.cp-logo').src;
    function decal(mat, p, w, h, angle = 0, tilt = 0) {
      return mesh(new T.PlaneGeometry(w, h), mat, p, [tilt, angle, 0, 'YXZ']);
    }
    function shadow(x, z, w, d, opacity) {
      const [ctx, map] = textureCanvas(128, 128);
      const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(13,23,38,1)');
      gradient.addColorStop(0.45, 'rgba(13,23,38,.77)');
      gradient.addColorStop(0.75, 'rgba(13,23,38,.26)');
      gradient.addColorStop(1, 'rgba(13,23,38,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      const mat = new T.MeshBasicMaterial({
        map,
        opacity,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      return mesh(new T.PlaneGeometry(w, d), mat, [x, 0.003, z], [-PI / 2, 0, 0]);
    }

    function car() {
      const rear = 1.265,
        front = -1.285,
        radius = city ? 0.322 : 0.312;
      const arches = [front, rear];
      const panelGap = material(0x57606b, 0.16, 0.5);
      const width = profile([
        [-2.03, 0.55],
        [-2, 0.69],
        [-1.9, 0.798],
        [-1.72, 0.84],
        [-1.38, 0.882],
        [-0.91, 0.872],
        [-0.45, 0.865],
        [0.37, 0.867],
        [0.99, 0.879],
        [1.33, 0.886],
        [1.69, 0.858],
        [1.88, 0.801],
        [1.965, 0.68],
        [1.98, 0.52],
      ]);
      const shoulder = profile([
        [-2.03, 0.645],
        [-1.91, 0.73],
        [-1.63, 0.794],
        [-1.14, 0.842],
        [-0.6, 0.876],
        [0, 0.9],
        [0.9, 0.963],
        [1.59, 1.015],
        [1.86, 0.998],
        [1.98, 0.93],
      ]);
      const roof = profile([
        [-1.12, 0.838],
        [-0.91, 0.99],
        [-0.5, 1.318],
        [-0.31, 1.431],
        [-0.12, 1.49],
        [0.5, 1.524],
        [0.95, 1.531],
        [1.36, 1.505],
        [1.51, 1.466],
        [1.62, 1.397],
        [1.76, 1.19],
        [1.87, 0.99],
      ]);
      const cabin = (x) => roof(x) + (city ? 0.048 * clamp((x + 1.1) * 2, 0, 1) * clamp((1.87 - x) * 3, 0, 1) : 0);
      const frontGlass = glazing(0.57),
        rearGlass = glazing(0.76);
      const high = (x, t) => cabin(x) - 0.044 * pow(t, 4);
      const topZ = (x) => width(x) - 0.05 - 0.195 * (cabin(x) - shoulder(x));
      const waist = (x) => shoulder(x) - 0.09;
      function bottom(x) {
        const dx = min(abs(x - front), abs(x - rear));
        const cut = radius + 0.053;
        if (dx < cut) return radius + sqrt(cut * cut - dx * dx);
        return 0.17 + max(0, 1 - (dx - cut) / 0.018) * (radius - 0.17) + 0.07 * max(0, abs(x) - 1.7);
      }
      function sideZ(x, y) {
        const t = clamp((y - 0.17) / (waist(x) - 0.17), 0, 1);
        const arch = Math.exp(
          -pow((Math.hypot(min(abs(x - front), abs(x - rear)), y - radius) - radius - 0.059) / 0.043, 2)
        );
        const crease = 0.008 * Math.exp(-pow((t - 0.87) / 0.057, 2)) - 0.008 * Math.exp(-pow((t - 0.21) / 0.12, 2));
        return width(x) - 0.017 + 0.018 * sin(PI * t) - 0.036 * pow(1 - t, 4) + 0.013 * arch + crease;
      }
      const rimTop = (x) => width(x) - 0.05;
      function windowZ(x, y) {
        const t = clamp((y - shoulder(x)) / (cabin(x) - 0.044 - shoulder(x)), 0, 1);
        return lerp(rimTop(x), topZ(x), t) + 0.018 * sin(t * PI);
      }
      box(black, [0, 0.235, 0], [3.68, 0.16, 1.31], 0.072);
      shadow(0, 0, 5.86, 2.88, 0.32);
      shadow(0, 0, 4.56, 2.33, 0.38);
      shadow(0.05, 0, 4.86, 1.92, 0.56);
      shadow(-1.6, 0, 1.45, 2.24, 0.38);
      shadow(1.5, 0, 1.54, 2.24, 0.32);
      // Habitáculo visible desde ambos lados. Volante, consola, asientos y reposacabezas.
      const fabric = material(0x2e353e, 0.02, 0.89);
      box(black, [0.31, 0.453, 0], [2.82, 0.36, 1.42], 0.12);
      box(trim, [-0.73, 0.777, 0], [0.52, 0.235, 1.477], 0.081);
      box(black, [-0.586, 0.89, 0.39], [0.252, 0.14, 0.467], 0.066);
      box(trim, [1.4, 0.798, 0], [0.69, 0.27, 1.417], 0.083);
      box(trim, [0.19, 0.645, 0], [1.14, 0.29, 0.25], 0.07);
      for (const s of sides) {
        box(trim, [0.333, 0.667, s * 0.764], [2.57, 0.31, 0.091], 0.036);
        for (const x of [0.18, 1.103]) {
          const z = s * 0.375;
          box(fabric, [x, 0.873, z], [0.166, 0.56, 0.49], 0.077, [0, 0, -0.16]);
          box(trim, [x - 0.051, 0.868, z], [0.15, 0.46, 0.344], 0.05, [0, 0, -0.16]);
          for (const dz of [-0.067, 0.067]) rod(iron, [x + 0.04, 1.12, z + dz], [x + 0.062, 1.23, z + dz], 0.009);
          box(fabric, [x + 0.059, 1.227, z], [0.128, 0.166, 0.269], 0.058, [0, 0, -0.08]);
        }
      }
      rod(black, [-0.6, 0.774, 0.38], [-0.37, 0.909, 0.38], 0.042);
      mesh(new T.TorusGeometry(0.172, 0.017, 10, 48), trim, [-0.37, 0.909, 0.38], [0, PI / 2, 0.394, 'ZYX']);
      box(trim, [-0.37, 0.909, 0.38], [0.067, 0.099, 0.143], 0.025);
      for (const s of sides) rod(trim, [-0.37, 0.909, 0.38], [-0.37, 0.909, 0.38 + s * 0.169], 0.015);
      rod(trim, [-0.37, 0.909, 0.38], [-0.305, 0.753, 0.38], 0.017);
      rod(black, [-0.26, 1.409, 0], [-0.33, 1.296, 0], 0.012);
      box(black, [-0.33, 1.296, 0], [0.04, 0.068, 0.225], 0.018);
      for (const s of sides) {
        for (const x of arches) {
          const z = s * 0.746;
          wheel(x, radius, z, radius, 0.207, s);
          shadow(x, z, 0.77, 0.45, 0.77);
          shadow(x, z, 0.47, 0.27, 0.92);
          disc(black, x, radius, s * 0.55, radius + 0.034, 0.18);
          const edge = [];
          for (let j = 0; j <= 38; j++) {
            const a = (PI * j) / 38;
            const x1 = x + (radius + 0.056) * cos(a),
              y = radius + (radius + 0.056) * sin(a);
            edge.push([x1, y, s * (width(x1) - 0.011)]);
          }
          const start = x + radius + 0.057,
            end = x - radius - 0.057;
          edge.unshift([start, 0.185, s * (width(start) - 0.04)]);
          edge.push([end, 0.185, s * (width(end) - 0.04)]);
          line(city ? trim : pearl, edge, city ? 0.025 : 0.011);
          // Interior del paso de rueda y borde de la salpicadera.
          surface(black, 36, 1, (u, v) => {
            const a = PI * u,
              px = x + (radius + 0.045) * cos(a);
            return [px, radius + (radius + 0.045) * sin(a), s * lerp(0.48, width(px) - 0.015, v)];
          });
        }
        // Puertas con una cintura curva y arcos recortados.
        surface(
          white,
          252,
          24,
          (u, v) => {
            const x = lerp(-2.03, 1.98, u),
              y = lerp(bottom(x), waist(x), v);
            return [x, y, s * sideZ(x, y)];
          },
          s < 0
        );
        surface(
          white,
          96,
          7,
          (u, v) => {
            const x = lerp(-2.03, 1.98, u);
            return [
              x,
              waist(x) + 0.09 * sin((v * PI) / 2),
              s * lerp(sideZ(x, waist(x)), rimTop(x), 1 - cos((v * PI) / 2)),
            ];
          },
          s < 0
        );
        // Pilares y marcos alrededor de los cristales, sin chapa opaca detrás.
        const h = city ? 0.042 : 0;
        const windowPoint = (x, y, d = 0.01) => [x, y, s * (windowZ(x, y) + d)];
        const glassEdge = profile([
          [-0.923, 0.886],
          [-0.713, 1.066 + h * 0.38],
          [-0.45, 1.274 + h * 0.8],
          [-0.25, 1.379 + h],
          [-0.04, 1.418 + h],
          [0.57, 1.45 + h],
          [1.02, 1.451 + h],
          [1.33, 1.438 + h],
          [1.434, 1.354 + h],
          [1.48, 1.282 + h],
        ]);
        const sill = (x) => Math.min(shoulder(x) + 0.037, cabin(x) - 0.044);
        const paneTop = (x) => clamp(glassEdge(x), sill(x), cabin(x) - 0.044);
        function surround(a, b, lower, upper) {
          surface(
            white,
            Math.max(12, Math.ceil((b - a) * 36)),
            5,
            (u, v) => {
              const x = lerp(a, b, u);
              return windowPoint(x, lerp(lower(x), upper(x), v), 0);
            },
            s < 0
          );
        }
        const roofEdge = (x) => cabin(x) - 0.044;
        surround(-1.12, -0.924, shoulder, roofEdge);
        surround(-0.924, 1.437, shoulder, sill);
        surround(-0.924, 1.437, paneTop, roofEdge);
        surround(1.437, 1.87, shoulder, roofEdge);
        function sideGlass(a, b, offset, mat, d) {
          surface(
            mat,
            44,
            9,
            (u, v) => {
              const x = lerp(a, b, u) + v * offset;
              const y = lerp(sill(x), paneTop(x), v);
              return windowPoint(x, y, d);
            },
            s < 0
          );
        }
        sideGlass(-0.924, -0.859, 0, trim, 0.002);
        sideGlass(-0.868, 0.234, 0.06, frontGlass, 0.003);
        sideGlass(0.22, 0.34, 0.06, trim, 0.004);
        sideGlass(0.331, 1.181, 0.06, rearGlass, 0.003);
        sideGlass(1.166, 1.242, 0.06, trim, 0.004);
        sideGlass(1.232, 1.38, 0.06, rearGlass, 0.003);
        sideGlass(1.364, 1.437, 0, trim, 0.005);
        line(
          trim,
          [-0.875, -0.598, 0.06, 0.58, 1.1, 1.429].map((x) => windowPoint(x, sill(x), 0.003)),
          0.012
        );
        line(
          trim,
          [-0.868, -0.698, -0.422, -0.235, 0, 0.56, 1.02, 1.3, 1.4, 1.434].map((x) =>
            windowPoint(x, paneTop(x), 0.003)
          ),
          0.018
        );
        line(
          trim,
          [
            [-0.86, 0],
            [-0.84, 0.32],
            [-0.82, 0.68],
            [-0.806, 1],
          ].map(([x, t]) => windowPoint(x, lerp(sill(x), paneTop(x), t), 0.007)),
          0.011
        );
        line(
          chrome,
          [-0.91, -0.65, -0.34, 0.25, 0.75, 1.35].map((x) => windowPoint(x, shoulder(x) + 0.03)),
          0.009
        );

        // Juntas de puertas, zócalos, manijas y espejos.
        const seam = (pts) => {
          const route = new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)));
          const points = route.getPoints(pts.length * 8).map(({ x, y }) => {
            const t = clamp((y - waist(x)) / 0.09, 0, 1);
            const z = y > waist(x) ? lerp(sideZ(x, waist(x)), rimTop(x), 1 - sqrt(1 - t * t)) : sideZ(x, y);
            return [x, y, s * (z + 0.002)];
          });
          line(panelGap, points, 0.0036);
        };
        seam([
          [-0.88, 0.85],
          [-0.906, 0.72],
          [-0.88, 0.43],
          [-0.8, 0.238],
          [-0.67, 0.22],
          [0.19, 0.22],
          [0.74, 0.226],
          [0.86, 0.313],
          [0.92, 0.547],
          [1.11, 0.72],
          [1.195, 0.973],
        ]);
        seam([
          [0.256, 0.907],
          [0.24, 0.772],
          [0.223, 0.56],
          [0.218, 0.23],
        ]);
        box(city ? trim : pearl, [-0.009, 0.18, 0.816 * s], [1.81, 0.083, 0.109], 0.032);
        for (const x of [0.056, 1.003]) {
          const y = waist(x) - 0.018;
          oval(iron, [x, y, s * (width(x) - 0.017)], [0.089, 0.023, 0.012]);
          box(city ? trim : white, [x, y + 0.004, s * (width(x) + 0.006)], [0.169, 0.032, 0.035], 0.014);
        }
        rod(trim, [-0.78, 0.936, 0.784 * s], [-0.721, 1.015, 0.947 * s], 0.039, 0.022);
        oval(trim, [-0.725, 1.029, 0.964 * s], [0.089, 0.063, 0.11]);
        oval(city ? trim : white, [-0.745, 1.049, 0.965 * s], [0.082, 0.055, 0.111]);
        oval(lens, [-0.805, 1.035, s * 1.003], [0.017, 0.008, 0.06], [0, 0.38 * s, 0]);
        oval(lens, [-0.662, 1.04, 0.973 * s], [0.017, 0.045, 0.084]);
        decal(logoMat, [-0.329, 0.546, s * 0.88], 0.796, 0.186, s > 0 ? 0 : PI);
        decal(
          labelTexture('Centro de Enseñanza Automovilística', '#243243', 43),
          [-0.325, 0.396, s * 0.88],
          0.75,
          0.094,
          s > 0 ? 0 : PI
        );
        decal(teaching, [0.642, 0.59, s * 0.887], 0.59, 0.084, s > 0 ? 0 : PI);
      }
      // Cofre y lunas curvadas.
      function bonnet(x, t) {
        return shoulder(x) + 0.041 * (1 - t * t);
      }
      surface(
        white,
        50,
        32,
        (u, v) => {
          const x = lerp(-2.028, -1.012, u),
            t = v * 2 - 1;
          return [x, bonnet(x, t), t * rimTop(x)];
        },
        true
      );
      // Parametrización común del techo, las dos lunas y sus juntas.
      const roofPoint = (x, t, d = 0) => [x, high(x, t) + d, t * topZ(x)];
      const windStart = (t) => -1.007 + 0.045 * t * t,
        windEnd = (t) => -0.252 - 0.034 * t * t;
      const backStart = (t) => 1.548 + 0.045 * t * t,
        backEnd = (t) => 1.837 - 0.034 * t * t;
      function roofStrip(mat, from, to, a = -1, b = 1) {
        surface(
          mat,
          36,
          32,
          (u, v) => {
            const t = lerp(a, b, v);
            return roofPoint(lerp(from(t), to(t), u), t);
          },
          true
        );
      }
      roofStrip(white, () => -1.07, windStart);
      roofStrip(white, windEnd, backStart);
      roofStrip(white, backEnd, () => 1.867);
      for (const [mat, from, to] of [
        [frontGlass, windStart, windEnd],
        [rearGlass, backStart, backEnd],
      ]) {
        roofStrip(mat, from, to, -0.943, 0.943);
        for (const s of sides) {
          const t = s * 0.943;
          roofStrip(white, from, to, Math.min(t, s), Math.max(t, s));
          line(
            trim,
            Array.from({ length: 26 }, (_, i) => roofPoint(lerp(from(t), to(t), i / 25), t)),
            0.012
          );
        }
        for (const boundary of [from, to])
          line(
            black,
            Array.from({ length: 25 }, (_, i) => {
              const t = lerp(-0.943, 0.943, i / 24);
              return roofPoint(boundary(t), t, 0.001);
            }),
            0.013
          );
      }
      surface(
        white,
        12,
        16,
        (u, v) => {
          const x = lerp(1.833, 1.981, u),
            t = v * 2 - 1;
          return [x, shoulder(x) + 0.047 * (1 - t * t), t * rimTop(x)];
        },
        true
      );
      for (const s of sides) {
        line(
          pearl,
          [-1.91, -1.72, -1.4, -1.11].map((x) => [x, bonnet(x, 0.745) + 0.003, s * rimTop(x) * 0.745]),
          0.007
        );
        line(
          black,
          [-0.83, -0.51, 0, 0.34, 0.83].map((t) => roofPoint(-0.948 + 0.017 * t, t * 0.455 + s * 0.418, 0.012)),
          0.008
        );
        rod(trim, roofPoint(-0.986, 0.675 * s, 0.004), roofPoint(-0.948, 0.421 * s, 0.018), 0.009);
      }
      for (const s of sides) {
        const x = s < 0 ? -2.026 : 1.978;
        surface(white, 22, 14, (u, v) => {
          const t = 2 * u - 1;
          return [
            x + s * 0.012 * (1 - t * t),
            lerp(0.19, shoulder(x) + 0.044 * (1 - t * t), v),
            t * lerp(sideZ(x, 0.35), rimTop(x), v),
          ];
        });
      }
      const hoodMat = labelTexture('ENSEÑANZA', '#149c8b', 96);
      decal(hoodMat, [-1.501, bonnet(-1.501, 0) + 0.012, 0], 0.9, 0.136, -PI / 2, -1.44);

      // Calandra, luces de los dos modelos y placas sin identificadores reales.
      box(white, [-1.917, 0.398, 0], [0.289, 0.374, 1.514], 0.115);
      box(city ? trim : dark, [-1.984, 0.556, 0], [0.152, city ? 0.226 : 0.192, 1.27], 0.064);
      box(black, [-2.02, 0.327, 0], [0.129, 0.157, 1.135], 0.052);
      box(city ? trim : white, [-1.938, 0.202, 0], [0.283, 0.079, 1.41], 0.036);
      box(trim, [-1.945, 0.167, 0], [0.266, 0.031, 1.405], 0.014);
      for (let i = -9; i <= 9; i++) {
        box(iron, [-2.085, 0.317, 0.055 * i], [0.008, 0.116, 0.006], 0);
        if (city) box(iron, [-2.064, 0.565, 0.043 * i], [0.014, 0.174, 0.011], 0);
      }
      for (let i = 0; i < 4; i++) {
        box(iron, [-2.086, 0.267 + i * 0.034, 0], [0.01, 0.009, 1.03], 0.004);
        if (!city) box(iron, [-2.062, 0.49 + i * 0.035, 0], [0.009, 0.009, 0.88], 0.003);
      }
      for (const s of sides) {
        // Las ópticas siguen la curvatura de la punta del guardabarros.
        function lamp(u, v, depth = 0) {
          const half = ((city ? 0.034 : 0.048) + 0.031 * sin(PI * u)) * (1 - 0.89 * pow(u, 5));
          const x = -2.076 + 0.043 * u + (city ? 0.235 : 0.31) * pow(u, 4);
          return [
            x + depth * (1 - u * u),
            0.604 + (city ? 0.105 : 0.139) * u * u + half * (2 * v - 1),
            s * (0.411 + 0.43 * u + 0.018 * sin(PI * u) - depth * u * u),
          ];
        }
        surface(dark, 32, 4, (u, v) => lamp(u, v));
        surface(lens, 32, 5, (u, v) => lamp(0.024 + 0.938 * u, 0.105 + 0.78 * v, -0.003));
        for (let j = 0; j < 6; j++) {
          const f = 0.752 + 0.025 * j;
          line(
            j < 2 ? amber : chrome,
            [lamp(f, 0.16, -0.006), lamp(f, 0.51, -0.006), lamp(f, 0.84, -0.006)],
            0.004
          );
        }
        for (const v of [0, 1]) surface(v ? pearl : white, 32, 1, (u, t) => lamp(u, v, 0.084 * t));
        line(
          trim,
          Array.from({ length: 24 }, (_, i) => lamp(i / 23, 1, -0.002)),
          0.005
        );
        for (const f of [0.315, 0.582]) {
          const [x, y, z] = lamp(f, 0.5, -0.005);
          const angle = s * (f - 0.15);
          oval(iron, [x, y, z], [0.011, 0.049, 0.05], [0, angle, 0]);
          oval(chrome, [x - 0.009, y, z], [0.01, 0.041, 0.041], [0, angle, 0]);
          oval(glass, [x - 0.017, y, z], [0.012, 0.03, 0.03], [0, angle, 0]);
          oval(led, [x - 0.024, y + 0.007, z], [0.008, 0.014, 0.016], [0, angle, 0]);
        }
        line(
          led,
          Array.from({ length: 15 }, (_, j) => lamp(0.054 + 0.062 * j, 0.112, -0.007)),
          0.007
        );
        box(trim, [-2.021, 0.324, 0.651 * s], [0.105, 0.148, 0.164], 0.047, [0, 0.396 * s, 0]);
        oval(satin, [-2.074, 0.326, 0.658 * s], [0.016, 0.042, 0.044], [0, 0.37 * s, 0]);
        oval(lens, [-2.086, 0.326, 0.662 * s], [0.012, 0.029, 0.03], [0, 0.37 * s, 0]);
        line(
          chrome,
          [
            [-2.073, 0.508, 0.028 * s],
            [-2.07, 0.532, 0.281 * s],
            [-2.065, 0.572, 0.466 * s],
          ],
          0.012
        );
        // Pilotos posteriores, luces de reversa y reflector inferior.
        box(red, [1.862, 0.808, 0.725 * s], [0.193, 0.307, 0.219], 0.068, [0, -0.64 * s, 0]);
        box(led, [1.863, 0.792, 0.737 * s], [0.2, 0.049, 0.218], 0.022, [0, -0.64 * s, 0]);
        box(red, [1.944, 0.326, 0.598 * s], [0.032, 0.034, 0.172], 0.014, [0, -0.35 * s, 0]);
      }
      if (city) {
        decal(labelTexture('FIAT', '#f2f6fe', 107), [-2.077, 0.566, 0], 0.626, 0.15, -PI / 2);
        for (const s of sides) {
          for (const [x, y] of [
            [-0.095, 1.523],
            [0.688, 1.567],
            [1.386, 1.539],
          ]) {
            box(trim, [x, y, 0.536 * s], [0.163, 0.065, 0.069], 0.021);
          }
          line(
            trim,
            [
              [-0.156, 1.515, 0.536 * s],
              [0.01, 1.569, 0.536 * s],
              [0.52, 1.603, 0.536 * s],
              [1.2, 1.597, 0.536 * s],
              [1.465, 1.531, 0.536 * s],
            ],
            0.026
          );
          line(
            satin,
            [
              [0.01, 1.585, 0.54 * s],
              [0.52, 1.62, 0.54 * s],
              [1.2, 1.613, 0.54 * s],
            ],
            0.011
          );
        }
      } else {
        const badge = [
          [-2.097, 0.686, 0],
          [-2.097, 0.561, 0.093],
          [-2.097, 0.436, 0],
          [-2.097, 0.561, -0.093],
        ];
        for (let i = 0; i < 4; i++) rod(chrome, badge[i], badge[(i + 1) % 4], 0.016, 0.016, 6);
      }
      box(trim, [1.885, 0.312, 0], [0.226, 0.221, 1.493], 0.089);
      box(white, [1.92, 0.51, 0], [0.185, 0.252, 1.41], 0.083);
      box(white, [1.555, 1.479 + (city ? 0.041 : 0), 0], [0.211, 0.059, 1.276], 0.028, [0, 0, -0.095]);
      box(red, [1.648, 1.47 + (city ? 0.041 : 0), 0], [0.029, 0.03, 0.52], 0.012);
      rod(black, [0.858, 1.517 + (city ? 0.04 : 0), 0], [1.063, 1.84, 0], 0.013, 0.004);
      for (const s of sides) {
        line(
          panelGap,
          [
            [1.939, 0.53, 0.64 * s],
            [1.962, 0.659, 0.641 * s],
            [1.956, 0.897, 0.635 * s],
            [1.879, 0.991, 0.621 * s],
            [1.818, 1.107, 0.656 * s],
          ],
          0.004
        );
      }
      box(trim, [1.996, 0.819, 0], [0.017, 0.041, 0.291], 0.008);
      decal(logoMat, [2.004, 0.918, 0], 0.43, 0.1, PI / 2);
      decal(teaching, [2.021, 0.53, 0], 0.751, 0.108, PI / 2);
      for (const s of sides) {
        const x = s < 0 ? -2.1 : 2.016,
          y = s < 0 ? 0.366 : 0.675;
        box(trim, [x, y, 0], [0.036, 0.169, 0.37], 0.016);
        box(yellow, [x + s * 0.016, y, 0], [0.016, 0.144, 0.349], 0.008);
      }
    }

    function motorcycle() {
      const front = -0.682,
        rear = 0.678,
        r = 0.304;
      const seat = material(0x1c1d24, 0.04, 0.87);
      shadow(0.02, 0, 2.68, 0.92, 0.32);
      shadow(0, 0, 1.66, 0.59, 0.42);
      shadow(-0.037, 0, 0.96, 0.49, 0.3);
      for (const x of [front, rear]) {
        wheel(x, r, 0, r, x < 0 ? 0.111 : 0.144, 1);
        shadow(x, 0, 0.387, 0.224, 0.84);
        shadow(x, 0, 0.228, 0.135, 0.86);
        rod(satin, [x, r, -0.122], [x, r, 0.122], 0.016);
      }
      // Bastidor, basculante y suspensión.
      for (const s of sides) {
        rod(iron, [-0.397, 0.818, s * 0.071], [0.179, 0.347, s * 0.094], 0.029);
        rod(dark, [-0.391, 0.826, s * 0.053], [0.132, 0.581, s * 0.11], 0.037);
        rod(dark, [0.126, 0.574, s * 0.112], [0.771, 0.836, s * 0.074], 0.024);
        rod(trim, [0.182, 0.352, s * 0.108], [0.553, 0.757, s * 0.077], 0.025);
        rod(dark, [0.174, 0.37, s * 0.113], [rear, r, s * 0.107], 0.034, 0.024, 6);
        rod(iron, [0.174, 0.406, s * 0.11], [rear, 0.322, s * 0.11], 0.017);
        rod(chrome, [0.18, 0.306, s * 0.117], [0.18, 0.306, s * 0.222], 0.013);
        rod(trim, [0.18, 0.306, s * 0.167], [0.18, 0.306, s * 0.247], 0.022);
        rod(satin, [0.421, 0.498, s * 0.091], [0.421, 0.498, s * 0.183], 0.012);
        cylinderBolt(0.182, 0.359, 0.143 * s, 0.021);
        // Barras inclinadas y horquilla.
        rod(chrome, [front, 0.306, s * 0.087], [-0.404, 0.944, s * 0.087], 0.02);
        rod(satin, [front, 0.317, s * 0.087], [-0.565, 0.59, s * 0.087], 0.029);
        rod(dark, [-0.571, 0.564, s * 0.087], [-0.55, 0.616, s * 0.087], 0.034);
        box(black, [-0.441, 0.847, s * 0.081], [0.078, 0.148, 0.065], 0.023, [0, 0, -0.398]);
        box(iron, [-0.566, 0.346, s * 0.08], [0.063, 0.104, 0.044], 0.015, [0, 0, -0.36]);
        disc(chrome, front, r, s * 0.12, 0.02, 0.01, 6);
      }
      function cylinderBolt(x, y, z, r) {
        disc(chrome, x, y, z, r, 0.014, 6);
      }
      rod(satin, [0.172, 0.695, 0], [0.374, 0.37, 0], 0.04);
      const spring = [];
      for (let i = 0; i <= 98; i++)
        spring.push([
          0.2 + (0.155 * i) / 98 + 0.048 * cos(i * 0.61),
          0.645 - (0.244 * i) / 98 + 0.028 * cos(i * 0.61),
          0.053 * sin(i * 0.61),
        ]);
      line(red, spring, 0.009);
      // Motor monocilíndrico, aletas, cárter y escape.
      box(iron, [-0.109, 0.443, 0], [0.285, 0.285, 0.267], 0.071, [0, 0, 0.27]);
      box(dark, [-0.186, 0.474, 0], [0.218, 0.137, 0.295], 0.027, [0, 0, 0.27]);
      for (let j = 0; j < 11; j++)
        box(
          j % 2 ? satin : iron,
          [-0.13 - 0.005 * j, 0.374 + 0.019 * j, 0],
          [0.198, 0.013, 0.293],
          0.005,
          [0, 0, 0.26]
        );
      disc(dark, 0.019, 0.341, 0, 0.142, 0.316);
      disc(iron, 0, 0.337, 0, 0.117, 0.342);
      for (const s of sides) {
        disc(trim, 0.005, 0.342, s * 0.18, 0.087, 0.023);
        ring(iron, 0.005, 0.342, s * 0.194, 0.072, 0.006);
        for (let i = 0; i < 7; i++)
          cylinderBolt(0.01 + 0.106 * cos((i * TAU) / 7), 0.341 + 0.106 * sin((i * TAU) / 7), s * 0.178, 0.007);
        rod(satin, [-0.349, 0.549, s * 0.116], [-0.284, 0.282, s * 0.119], 0.009);
      }
      box(trim, [-0.314, 0.51, 0], [0.054, 0.219, 0.27], 0.014, [0, 0, 0.2]);
      for (let j = 0; j < 7; j++)
        box(iron, [-0.324 - 0.006 * j, 0.42 + 0.027 * j, 0], [0.025, 0.008, 0.265], 0.002, [0, 0, 0.2]);
      line(
        iron,
        [
          [-0.292, 0.43, 0],
          [-0.359, 0.327, 0],
          [-0.288, 0.207, 0],
          [0.066, 0.178, -0.086],
          [0.363, 0.231, -0.168],
        ],
        0.025
      );
      rod(trim, [0.289, 0.21, -0.168], [0.704, 0.432, -0.172], 0.059, 0.076);
      rod(satin, [0.33, 0.235, -0.17], [0.685, 0.422, -0.172], 0.065, 0.082, 9);
      rod(black, [0.7, 0.429, -0.17], [0.751, 0.455, -0.17], 0.054, 0.049);
      ring(iron, rear, r, 0.109, 0.106, 0.011);
      for (const y of [1, -1]) rod(iron, [0.135, 0.345 + y * 0.061, 0.112], [rear, r + y * 0.108, 0.112], 0.009);
      // Depósito y sillín formados por secciones elípticas variables.
      function body(mat, sections) {
        const [mid, height, width] = [1, 2, 3].map((n) => profile(sections.map((p) => [p[0], p[n]])));
        surface(mat, 42, 32, (u, v) => {
          const x = lerp(sections[0][0], sections[sections.length - 1][0], u);
          const t = TAU * v;
          return [x, mid(x) + height(x) * sin(t), width(x) * cos(t)];
        });
      }
      body(material(0x272e37, 0.57, 0.18), [
        [-0.402, 0.775, 0.008, 0.016],
        [-0.333, 0.772, 0.121, 0.161],
        [-0.181, 0.748, 0.181, 0.205],
        [-0.033, 0.719, 0.14, 0.169],
        [0.135, 0.675, 0.065, 0.129],
        [0.218, 0.668, 0.009, 0.018],
      ]);
      rod(chrome, [-0.193, 0.917, 0], [-0.193, 0.937, 0], 0.046);
      rod(dark, [-0.193, 0.936, 0], [-0.193, 0.94, 0], 0.034);
      body(seat, [
        [0.049, 0.76, 0.012, 0.055],
        [0.108, 0.721, 0.048, 0.13],
        [0.259, 0.727, 0.037, 0.145],
        [0.42, 0.776, 0.068, 0.161],
        [0.535, 0.83, 0.04, 0.15],
        [0.73, 0.863, 0.043, 0.114],
        [0.805, 0.878, 0.012, 0.023],
      ]);
      body(trim, [
        [0.071, 0.639, 0.022, 0.089],
        [0.21, 0.615, 0.099, 0.125],
        [0.39, 0.659, 0.089, 0.134],
        [0.52, 0.726, 0.011, 0.087],
      ]);
      body(dark, [
        [0.344, 0.696, 0.039, 0.104],
        [0.512, 0.739, 0.08, 0.144],
        [0.743, 0.793, 0.065, 0.126],
        [0.839, 0.829, 0.024, 0.057],
      ]);
      oval(red, [0.815, 0.828, 0], [0.055, 0.028, 0.105]);
      box(trim, [0.862, 0.718, 0], [0.032, 0.22, 0.126], 0.01, [0, 0, 0.37]);
      box(yellow, [0.89, 0.686, 0], [0.018, 0.115, 0.162], 0.008, [0, 0, 0.37]);
      for (const s of sides) {
        // Ribete del sillín, estribos, conexiones del motor y luces posteriores.
        line(
          iron,
          [
            [0.089, 0.71, s * 0.128],
            [0.253, 0.718, s * 0.144],
            [0.416, 0.763, s * 0.16],
            [0.535, 0.823, s * 0.151],
            [0.72, 0.855, s * 0.115],
          ],
          0.003
        );
        rod(trim, [0.72, 0.774, s * 0.068], [0.763, 0.775, s * 0.203], 0.011);
        oval(black, [0.763, 0.775, s * 0.207], [0.036, 0.021, 0.048]);
        oval(amber, [0.783, 0.777, s * 0.207], [0.025, 0.014, 0.043]);
        rod(satin, [0.346, 0.59, s * 0.116], [0.429, 0.501, s * 0.161], 0.009);
        rod(satin, [0.429, 0.501, s * 0.161], [0.575, 0.687, s * 0.126], 0.009);
        line(
          black,
          [
            [-0.28, 0.562, s * 0.126],
            [-0.249, 0.456, s * 0.159],
            [-0.214, 0.283, s * 0.16],
            [-0.137, 0.268, s * 0.147],
          ],
          0.008
        );
        for (let j = 0; j < 5; j++) ring(satin, 0.18, 0.306, s * (0.19 + j * 0.011), 0.022, 0.0017);
        const panel = (mat, points) => {
          const pts = points.map(([x, y, z]) => V(x, y, s * z));
          const center = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length);
          center.z += s * 0.012;
          surface(mat, points.length, 1, (u, v) =>
            (v === 0 ? center : pts[Math.round(u * points.length) % points.length]).toArray()
          );
        };
        panel(white, [
          [-0.386, 0.773, 0.146],
          [-0.246, 0.852, 0.189],
          [-0.094, 0.733, 0.199],
          [0.115, 0.676, 0.154],
          [0.29, 0.67, 0.129],
          [0.13, 0.564, 0.148],
          [-0.199, 0.59, 0.177],
          [-0.292, 0.643, 0.194],
        ]);
        panel(pearl, [
          [-0.388, 0.777, 0.146],
          [-0.29, 0.644, 0.19],
          [-0.315, 0.539, 0.155],
          [-0.412, 0.613, 0.12],
        ]);
        panel(black, [
          [-0.354, 0.758, 0.165],
          [-0.238, 0.815, 0.205],
          [-0.126, 0.705, 0.209],
          [-0.301, 0.715, 0.194],
        ]);
        panel(acid, [
          [-0.326, 0.779, 0.183],
          [-0.254, 0.826, 0.201],
          [-0.27, 0.789, 0.207],
          [-0.323, 0.755, 0.188],
        ]);
        panel(trim, [
          [0.28, 0.66, 0.153],
          [0.477, 0.761, 0.169],
          [0.727, 0.814, 0.126],
          [0.574, 0.721, 0.153],
          [0.372, 0.625, 0.147],
        ]);
        panel(acid, [
          [0.344, 0.675, 0.171],
          [0.537, 0.768, 0.164],
          [0.603, 0.764, 0.158],
          [0.482, 0.722, 0.165],
        ]);
        decal(teaching, [-0.076, 0.637, s * 0.192], 0.284, 0.038, s > 0 ? 0 : PI);
        box(white, [0.314, 0.692, s * 0.152], [0.22, 0.071, 0.015], 0.006, [0, 0, 0.321]);
        decal(logoMat, [0.314, 0.692, s * 0.162], 0.197, 0.046, s > 0 ? 0 : PI).rotateZ(0.321 * s);
        panel(white, [
          [-0.568, 0.975, 0.104],
          [-0.48, 0.938, 0.143],
          [-0.542, 0.802, 0.153],
          [-0.643, 0.721, 0.073],
          [-0.61, 0.834, 0.11],
        ]);
        panel(iron, [
          [-0.595, 0.922, 0.133],
          [-0.509, 0.943, 0.151],
          [-0.56, 0.815, 0.156],
          [-0.643, 0.748, 0.079],
        ]);
        panel(acid, [
          [-0.58, 0.899, 0.146],
          [-0.571, 0.917, 0.154],
          [-0.55, 0.903, 0.157],
          [-0.586, 0.837, 0.144],
        ]);
        line(
          iron,
          [
            [0.241, 0.394, 0.11 * s],
            [0.27, 0.454, 0.121 * s],
            [0.411, 0.496, 0.105 * s],
          ],
          0.012
        );
        line(
          black,
          [
            [-0.14, 0.552, s * 0.101],
            [-0.072, 0.43, s * 0.16],
            [0.071, 0.426, s * 0.166],
            [0.153, 0.475, s * 0.12],
          ],
          0.008
        );
        line(
          iron,
          [
            [0.556, 0.814, s * 0.132],
            [0.723, 0.9, s * 0.13],
            [0.801, 0.896, s * 0.078],
          ],
          0.013
        );
        // Puños, manetas, espejos y cables.
        line(
          satin,
          [
            [-0.412, 0.962, 0],
            [-0.421, 0.973, 0.119 * s],
            [-0.422, 1.018, 0.186 * s],
            [-0.384, 1.04, 0.34 * s],
          ],
          0.013
        );
        rod(black, [-0.401, 1.031, s * 0.246], [-0.379, 1.041, s * 0.37], 0.021);
        cylinderBolt(-0.38, 1.041, 0.374 * s, 0.017);
        box(trim, [-0.408, 1.037, 0.228 * s], [0.067, 0.06, 0.057], 0.016);
        line(
          chrome,
          [
            [-0.426, 1.04, 0.211 * s],
            [-0.475, 1.034, 0.25 * s],
            [-0.452, 1.007, 0.354 * s],
          ],
          0.006
        );
        line(
          iron,
          [
            [-0.423, 1.06, 0.219 * s],
            [-0.465, 1.177, 0.243 * s],
            [-0.489, 1.244, 0.318 * s],
          ],
          0.007
        );
        oval(trim, [-0.491, 1.252, 0.349 * s], [0.031, 0.05, 0.084], [s * 0.21, -s * 0.34, 0.05]);
        oval(lens, [-0.47, 1.253, 0.35 * s], [0.015, 0.039, 0.068], [s * 0.21, -s * 0.34, 0.05]);
        line(
          black,
          [
            [-0.425, 1.03, 0.211 * s],
            [-0.548, 0.966, 0.144 * s],
            [-0.407, 0.811, 0.119 * s],
            [-0.35, 0.599, 0.107 * s],
          ],
          0.006
        );
        oval(trim, [-0.579, 0.853, 0.156 * s], [0.043, 0.018, 0.059]);
        oval(amber, [-0.599, 0.855, 0.168 * s], [0.026, 0.013, 0.05]);
      }
      // Guardabarros con franja central, careta y faro.
      function fender(mat, x, from, to, breadth, alt, side) {
        surface(mat, 40, 10, (u, v) => {
          const a = lerp(from, to, u),
            t = (2 * v - 1) * breadth + side,
            rr = r + alt - 0.026 * t * t;
          return [x + cos(a) * rr, r + sin(a) * rr, t * 0.091];
        });
      }
      fender(white, front, 0.497, 2.326, 1, 0.046, 0);
      for (const side of [-0.56, 0.56]) fender(acid, front, 1.267, 2.304, 0.103, 0.049, side);
      fender(trim, rear, 1.295, 2.88, 1, 0.041, 0);
      oval(dark, [-0.536, 0.847, 0], [0.121, 0.19, 0.143], [0, 0, -0.349]);
      oval(lens, [-0.611, 0.807, 0], [0.06, 0.117, 0.119], [0, 0, -0.405]);
      line(
        led,
        [
          [-0.647, 0.855, -0.098],
          [-0.672, 0.807, -0.067],
          [-0.649, 0.728, 0],
          [-0.672, 0.807, 0.067],
          [-0.647, 0.855, 0.098],
        ],
        0.009
      );
      box(dark, [-0.576, 0.955, 0], [0.104, 0.141, 0.249], 0.034, [0, 0, -0.355]);
      box(glass, [-0.607, 0.979, 0], [0.048, 0.142, 0.237], 0.024, [0, 0, -0.345]);
      surface(glazing(0.7), 16, 15, (u, v) => {
        const t = 2 * u - 1;
        return [-0.688 + 0.066 * v + 0.038 * t * t, 0.935 + 0.186 * v, t * (0.132 - 0.044 * v * v)];
      });
      for (const s of sides) {
        rod(trim, [-0.625, 0.929, 0.105 * s], [-0.559, 1.049, 0.088 * s], 0.009);
        oval(satin, [-0.647, 0.972, 0.084 * s], [0.004, 0.007, 0.007]);
        line(
          chrome,
          [
            [-0.63, 0.872, 0.107 * s],
            [-0.68, 0.837, 0.065 * s],
            [-0.667, 0.757, 0.038 * s],
            [-0.653, 0.739, 0],
          ],
          0.005
        );
      }
      oval(dark, [-0.663, 0.805, 0], [0.024, 0.059, 0.069], [0, 0, -0.405]);
      oval(chrome, [-0.674, 0.805, 0], [0.021, 0.05, 0.053], [0, 0, -0.405]);
      oval(glass, [-0.681, 0.805, 0], [0.019, 0.038, 0.042], [0, 0, -0.405]);
      oval(led, [-0.693, 0.804, 0], [0.011, 0.022, 0.027], [0, 0, -0.405]);
      line(
        iron,
        [
          [-0.615, 0.901, -0.089],
          [-0.68, 0.864, 0],
          [-0.615, 0.901, 0.089],
        ],
        0.01
      );
      box(white, [-0.311, 0.255, 0], [0.119, 0.09, 0.211], 0.019, [0, 0, -0.56]);
      box(trim, [0.012, 0.201, 0], [0.364, 0.035, 0.21], 0.017);
    }

    if (bike) motorcycle();
    else car();

    // Agrupar partes opacas por acabado mantiene bajo el número de llamadas a la GPU.
    const batches = new Map();
    for (const part of [...root.children]) {
      if (part.material.transparent) continue;
      part.updateMatrix();
      const original = part.geometry;
      const geo = original.index ? original.toNonIndexed() : original;
      geo.applyMatrix4(part.matrix);
      if (!batches.has(part.material)) batches.set(part.material, []);
      batches.get(part.material).push(geo);
      root.remove(part);
      if (geo !== original) original.dispose();
    }
    for (const [mat, chunks] of batches) {
      const merged = T.mergeGeometries(chunks);
      // Oclusión suave en los bajos y cerca de los pasos de rueda. Se calcula una sola vez.
      if (!bike && mat === white) {
        const points = merged.attributes.position;
        const colors = new Float32Array(points.count * 3);
        for (let i = 0; i < points.count; i++) {
          const x = points.getX(i),
            y = points.getY(i);
          const lower = clamp((0.58 - y) / 0.45, 0, 1);
          const arch = Math.abs(Math.hypot(abs(x) - 1.275, y - 0.315) - 0.358);
          const shade = 1 - 0.33 * lower * lower - 0.12 * Math.exp(-arch * 24);
          colors.fill(shade, 3 * i, 3 * i + 3);
        }
        merged.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        mat.vertexColors = true;
      }
      mesh(merged, mat);
      chunks.forEach((g) => g.dispose());
    }
    return root;
  }

  // Copia del logo institucional para WebGL al abrir directamente con file://.
  const localLogo =
    'data:image/png;base64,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';

  window.ceaVehicle = (stage, version) => {
    const T = window.CEAThree;
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute(
      'aria-label',
      'Modelo 3D. Usa las flechas para rotar y las teclas más y menos para cambiar el zoom.'
    );
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL 2 no disponible');
    const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
    renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, 1.25, 1.85));
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = version === 'moto' ? 0.96 : 0.82;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(25, 1, 0.025, 60);
    const orbit = new T.OrbitControls(camera, canvas);
    orbit.enablePan = false;
    orbit.maxPolarAngle = PI * 0.493;
    orbit.minPolarAngle = 0.07;
    orbit.zoomSpeed = 0.72;
    const bike = version === 'moto';
    const target = new T.Vector3(0, bike ? 0.61 : 0.67, 0);
    orbit.target.copy(target);
    let alive = true,
      frame = 0,
      base = 0,
      env;
    function draw() {
      if (alive && !frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (alive) renderer.render(scene, camera);
        });
    }
    const watcher = new ResizeObserver(resize);
    function reset() {
      camera.position
        .set(bike ? -0.57 : -0.87, bike ? 0.205 : 0.227, bike ? 0.9 : 0.83)
        .setLength(base)
        .add(target);
      orbit.target.copy(target);
      orbit.update();
      draw();
    }
    function resize() {
      const width = stage.clientWidth,
        height = stage.clientHeight;
      if (!width || !height) return;
      const prev = base,
        zoom = prev ? camera.position.distanceTo(target) / prev : 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      base = max((bike ? 5.22 : 11.05) / camera.aspect, bike ? 3.76 : 7.07);
      orbit.minDistance = bike ? 1.23 : 2.53;
      orbit.maxDistance = base * 1.8;
      renderer.setSize(width, height, false);
      if (!prev) reset();
      else {
        camera.position
          .sub(target)
          .setLength(base * zoom)
          .add(target);
        orbit.update();
      }
      draw();
    }
    function action(what) {
      if (what === 'reset') return reset();
      const offset = camera.position.sub(target);
      if (what === 'left' || what === 'right')
        offset.applyAxisAngle(new T.Vector3(0, 1, 0), what === 'left' ? PI / 8 : -PI / 8);
      if (what === 'up' || what === 'down') {
        const axis = new T.Vector3(0, 1, 0).cross(offset).normalize();
        offset.applyAxisAngle(axis, what === 'up' ? -0.116 : 0.116);
      }
      if (what === 'in' || what === 'out') offset.multiplyScalar(what === 'in' ? 0.84 : 1 / 0.84);
      offset.add(target);
      orbit.update();
      draw();
    }
    function onKey(e) {
      const key = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
        '+': 'in',
        '=': 'in',
        '-': 'out',
        0: 'reset',
      }[e.key];
      if (!key || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      action(key);
    }
    function dispose() {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      orbit.removeEventListener('change', draw);
      orbit.dispose();
      canvas.removeEventListener('keydown', onKey);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      env?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
    try {
      const room = new T.RoomEnvironment();
      // Paneles de estudio fuera del encuadre que se reflejan al girar el vehículo.
      function softbox(x, y, z, w, h, radiance, angle) {
        const material = new T.MeshBasicMaterial({
          color: new T.Color(radiance * 0.94, radiance * 0.975, radiance),
          side: T.DoubleSide,
        });
        const panel = new T.Mesh(new T.PlaneGeometry(w, h), material);
        panel.position.set(x, y, z);
        panel.rotation.set(0, angle, -0.15);
        room.add(panel);
      }
      softbox(-5.8, 3.3, -4.9, 6.8, 1.2, 6.6, 0.82);
      softbox(5.7, 2.6, 5.1, 7.4, 1.4, 5.8, 0.76);
      softbox(-5.8, 1.75, 4.25, 4.6, 0.65, 3.7, -0.88);
      softbox(5.8, 1.35, -4.6, 5.5, 0.7, 4.4, -0.9);
      const generator = new T.PMREMGenerator(renderer);
      env = generator.fromScene(room, 0.018, 0.1, 100, { size: 128 });
      scene.environment = env.texture;
      scene.environmentIntensity = 0.78;
      generator.dispose();
      room.dispose();
      scene.add(new T.HemisphereLight(0xf1f6ff, 0x858283, 0.54));
      const lamp = new T.DirectionalLight(0xfff8ed, 1.52);
      lamp.position.set(-5, 6, 2.1);
      const rim = new T.DirectionalLight(0xc1daff, 1.18);
      rim.position.set(2, 2, -4);
      scene.add(lamp, rim, buildVehicle(T, version, draw));
      stage.append(canvas);
      canvas.addEventListener('keydown', onKey);
      orbit.addEventListener('change', draw);
      resize();
      watcher.observe(stage);
      renderer.render(scene, camera);
      return { action, resize, dispose };
    } catch (error) {
      dispose();
      throw error;
    }
  };
})();
