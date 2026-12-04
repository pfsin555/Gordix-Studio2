// SVG curve flattening adapted from Gordix-studio CNC.html (MIT).
export function flattenSVGPath(d, spacing) {
            const result = [];
            if (!d) return result;
            const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
            const cmdRe = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;
            const clampN = n => Math.max(8, Math.min(20000, Math.ceil(n)));

            let cx = 0, cy = 0, sx = 0, sy = 0;
            let cur = null;                 // 目前子路徑的點
            let lastCubic = null;           // 上一段三次曲線第二控制點 (供 S 反射)
            let lastQuad = null;            // 上一段二次曲線控制點 (供 T 反射)

            const flush = (closed = false) => { if (cur && cur.length > 1) { cur.closed = closed; result.push(cur); } cur = null; };
            const ensure = () => { if (!cur) cur = [{ x: cx, y: cy }]; };
            const lineTo = (x, y) => { ensure(); cur.push({ x, y }); cx = x; cy = y; };

            function cubicTo(x1, y1, x2, y2, x, y) {
                ensure();
                const est = Math.hypot(x1 - cx, y1 - cy) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2);
                const n = clampN(est / spacing);
                const x0 = cx, y0 = cy;
                for (let i = 1; i < n; i++) {
                    const t = i / n, u = 1 - t;
                    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
                    cur.push({ x: a * x0 + b * x1 + c * x2 + e * x, y: a * y0 + b * y1 + c * y2 + e * y });
                }
                cur.push({ x, y });
                cx = x; cy = y;
            }
            function quadTo(x1, y1, x, y) {
                ensure();
                const est = Math.hypot(x1 - cx, y1 - cy) + Math.hypot(x - x1, y - y1);
                const n = clampN(est / spacing);
                const x0 = cx, y0 = cy;
                for (let i = 1; i < n; i++) {
                    const t = i / n, u = 1 - t;
                    cur.push({ x: u * u * x0 + 2 * u * t * x1 + t * t * x, y: u * u * y0 + 2 * u * t * y1 + t * t * y });
                }
                cur.push({ x, y });
                cx = x; cy = y;
            }
            function arcTo(rx, ry, rotDeg, large, sweep, x, y) {
                const x0 = cx, y0 = cy;
                if (x0 === x && y0 === y) return;
                rx = Math.abs(rx); ry = Math.abs(ry);
                if (rx === 0 || ry === 0) { lineTo(x, y); return; }
                const phi = (rotDeg % 360) * Math.PI / 180, cosP = Math.cos(phi), sinP = Math.sin(phi);
                const dx2 = (x0 - x) / 2, dy2 = (y0 - y) / 2;
                const x1p = cosP * dx2 + sinP * dy2, y1p = -sinP * dx2 + cosP * dy2;
                const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
                if (lam > 1) { const k = Math.sqrt(lam); rx *= k; ry *= k; }
                const rx2 = rx * rx, ry2 = ry * ry;
                let num = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p;
                const den = rx2 * y1p * y1p + ry2 * x1p * x1p;
                let co = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
                if (large === sweep) co = -co;
                const cxp = co * (rx * y1p / ry), cyp = co * -(ry * x1p / rx);
                const ccx = cosP * cxp - sinP * cyp + (x0 + x) / 2;
                const ccy = sinP * cxp + cosP * cyp + (y0 + y) / 2;
                const ang = (ux, uy, vx, vy) => {
                    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
                    return a;
                };
                const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
                let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
                if (!sweep && dth > 0) dth -= 2 * Math.PI;
                else if (sweep && dth < 0) dth += 2 * Math.PI;
                ensure();
                const n = clampN(Math.max(rx, ry) * Math.abs(dth) / spacing);
                for (let i = 1; i < n; i++) {
                    const th = th1 + dth * i / n;
                    const ex = rx * Math.cos(th), ey = ry * Math.sin(th);
                    cur.push({ x: cosP * ex - sinP * ey + ccx, y: sinP * ex + cosP * ey + ccy });
                }
                cur.push({ x, y });
                cx = x; cy = y;
            }

            let m;
            while ((m = cmdRe.exec(d)) !== null) {
                const cmd = m[1], upper = cmd.toUpperCase(), rel = cmd !== upper, str = m[2];
                let pos = 0;
                const more = () => { while (pos < str.length && /[\s,]/.test(str[pos])) pos++; return pos < str.length; };
                const num = () => { more(); NUM.lastIndex = pos; const r = NUM.exec(str); if (!r) { pos = str.length; return NaN; } pos = NUM.lastIndex; return parseFloat(r[0]); };
                const flag = () => { more(); const c = str[pos]; if (c === '0' || c === '1') { pos++; return c === '1'; } pos = str.length; return false; };

                if (upper === 'Z') {
                    if (cur && (cx !== sx || cy !== sy)) lineTo(sx, sy);
                    flush(true);
                    cx = sx; cy = sy;
                    lastCubic = lastQuad = null;
                    continue;
                }
                let first = true;
                while (more()) {
                    if (upper === 'M') {
                        let x = num(), y = num();
                        if (isNaN(x) || isNaN(y)) break;
                        if (rel) { x += cx; y += cy; }
                        if (first) {
                            flush();
                            cx = x; cy = y; sx = x; sy = y;
                            cur = [{ x, y }];
                            first = false;
                        } else {
                            lineTo(x, y);      // M 之後多餘的座標視為 L
                        }
                        lastCubic = lastQuad = null;
                    } else if (upper === 'L') {
                        let x = num(), y = num(); if (isNaN(x) || isNaN(y)) break;
                        if (rel) { x += cx; y += cy; }
                        lineTo(x, y); lastCubic = lastQuad = null;
                    } else if (upper === 'H') {
                        let x = num(); if (isNaN(x)) break;
                        if (rel) x += cx;
                        lineTo(x, cy); lastCubic = lastQuad = null;
                    } else if (upper === 'V') {
                        let y = num(); if (isNaN(y)) break;
                        if (rel) y += cy;
                        lineTo(cx, y); lastCubic = lastQuad = null;
                    } else if (upper === 'C') {
                        let x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num();
                        if ([x1, y1, x2, y2, x, y].some(isNaN)) break;
                        if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy; }
                        cubicTo(x1, y1, x2, y2, x, y); lastCubic = { x: x2, y: y2 }; lastQuad = null;
                    } else if (upper === 'S') {
                        let x2 = num(), y2 = num(), x = num(), y = num();
                        if ([x2, y2, x, y].some(isNaN)) break;
                        if (rel) { x2 += cx; y2 += cy; x += cx; y += cy; }
                        const x1 = lastCubic ? 2 * cx - lastCubic.x : cx, y1 = lastCubic ? 2 * cy - lastCubic.y : cy;
                        cubicTo(x1, y1, x2, y2, x, y); lastCubic = { x: x2, y: y2 }; lastQuad = null;
                    } else if (upper === 'Q') {
                        let x1 = num(), y1 = num(), x = num(), y = num();
                        if ([x1, y1, x, y].some(isNaN)) break;
                        if (rel) { x1 += cx; y1 += cy; x += cx; y += cy; }
                        quadTo(x1, y1, x, y); lastQuad = { x: x1, y: y1 }; lastCubic = null;
                    } else if (upper === 'T') {
                        let x = num(), y = num(); if (isNaN(x) || isNaN(y)) break;
                        if (rel) { x += cx; y += cy; }
                        const x1 = lastQuad ? 2 * cx - lastQuad.x : cx, y1 = lastQuad ? 2 * cy - lastQuad.y : cy;
                        quadTo(x1, y1, x, y); lastQuad = { x: x1, y: y1 }; lastCubic = null;
                    } else if (upper === 'A') {
                        const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag();
                        let x = num(), y = num();
                        if ([rx, ry, rot, x, y].some(isNaN)) break;
                        if (rel) { x += cx; y += cy; }
                        arcTo(rx, ry, rot, large, sweep, x, y); lastCubic = lastQuad = null;
                    } else break;
                }
            }
            flush();
            // 過濾長度為 0 的退化子路徑
            return result.filter(sp => sp.some(pt => pt.x !== sp[0].x || pt.y !== sp[0].y));
        }
