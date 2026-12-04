// Adapted from Gordix-studio CNC.html (MIT), retaining arc-length placement and corner avoidance.
export function tabCountForLength(L){return L<=200?2:L<=600?3:4;}
        export function planTabsForPath(path, W) {
            const res = { L: 0, spans: [], warns: [], n: 0, n0: 0 };
            if (!path || path.length < 3) return res;
            const cum = [0];
            for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
            const L = cum[cum.length - 1];
            res.L = L;
            res.cum = cum;
            const closed = Math.hypot(path[0].x - path[path.length - 1].x, path[0].y - path[path.length - 1].y) < 0.01;

            const pointAtS = (s) => {
                s = Math.max(0, Math.min(L, s));
                let lo = 0, hi = cum.length - 1;
                while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
                const seg = cum[hi] - cum[lo];
                const t = seg > 1e-9 ? (s - cum[lo]) / seg : 0;
                return { x: path[lo].x + (path[hi].x - path[lo].x) * t, y: path[lo].y + (path[hi].y - path[lo].y) * t };
            };

            // 轉角：以 ±1mm 視窗計算前後方向夾角，> 35° 視為轉角 (折線上的圓弧每點轉角很小，不會被誤判)
            const corners = [];
            const look = 1.0;
            for (let i = 1; i < path.length - 1; i++) {
                const s = cum[i];
                const pb = pointAtS(s - look), pa = pointAtS(s + look), p = path[i];
                const v1x = p.x - pb.x, v1y = p.y - pb.y, v2x = pa.x - p.x, v2y = pa.y - p.y;
                const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
                if (n1 < 1e-6 || n2 < 1e-6) continue;
                const c = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
                if (Math.acos(c) * 180 / Math.PI > 35) {
                    if (!corners.length || s - corners[corners.length - 1] > 0.5) corners.push(s);
                }
            }
            if (closed) {
                const pb = pointAtS(L - look), pa = pointAtS(look), p = path[0];
                const v1x = p.x - pb.x, v1y = p.y - pb.y, v2x = pa.x - p.x, v2y = pa.y - p.y;
                const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
                if (n1 > 1e-6 && n2 > 1e-6) {
                    const c = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
                    if (Math.acos(c) * 180 / Math.PI > 35) corners.push(0, L);
                }
            }

            const n0 = tabCountForLength(L);
            let n = n0;
            const margin = 1.0;
            while (n > 1 && (L - 2 * margin) / n < W + 2) n--;
            if (L - 2 * margin < W + 0.5) { res.warns.push({ code: 'short' }); return res; }
            res.n0 = n0; res.n = n;
            if (n < n0) res.warns.push({ code: 'reduced', n0, n });

            const lo = W / 2 + margin, hi = L - W / 2 - margin;
            const spacing = L / n;
            const halfWin = Math.min(0.3 * spacing, 40);
            const centers = [];
            for (let k = 0; k < n; k++) {
                const ideal = Math.max(lo, Math.min(hi, (k + 0.5) * spacing));
                let best = ideal, bestScore = -Infinity;
                const a = Math.max(lo, ideal - halfWin), b = Math.min(hi, ideal + halfWin);
                for (let s = a; s <= b + 1e-9; s += 0.5) {
                    let clear = 10;
                    for (let c = 0; c < corners.length; c++) {
                        clear = Math.min(clear, Math.abs(s - corners[c]) - W / 2);
                        if (clear < 0) break;
                    }
                    let score = Math.min(clear, 10) - 0.01 * Math.abs(s - ideal);
                    if (clear < 0) score -= 20;
                    if (score > bestScore) { bestScore = score; best = s; }
                }
                centers.push(best);
            }
            centers.forEach(sc => res.spans.push({ s0: sc - W / 2, s1: sc + W / 2, sc, center: pointAtS(sc) }));

            // 橋位間距檢查
            const minGap = Math.max(10, 2 * W);
            let worstGap = Infinity, worstEuc = Infinity;
            const T = res.spans;
            for (let i = 0; i < T.length && T.length >= 2; i++) {
                const A = T[i], B = T[(i + 1) % T.length];
                const gap = (i + 1 < T.length) ? (B.s0 - A.s1) : (closed ? (B.s0 + L - A.s1) : Infinity);
                worstGap = Math.min(worstGap, gap);
            }
            for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
                worstEuc = Math.min(worstEuc, Math.hypot(T[i].center.x - T[j].center.x, T[i].center.y - T[j].center.y));
            }
            if (worstGap < minGap) res.warns.push({ code: 'gap', gap: worstGap.toFixed(1), min: minGap.toFixed(0) });
            const minEuc = Math.max(12, 1.5 * W);
            if (worstEuc < minEuc && worstGap >= minGap) res.warns.push({ code: 'near', d: worstEuc.toFixed(1), min: minEuc.toFixed(0) });
            const ratio = T.length * W / L;
            if (ratio > 0.4) res.warns.push({ code: 'ratio', pct: (ratio * 100).toFixed(0) });
            res.pointAtS = pointAtS;
            return res;
        }

        // 依規劃結果把橋位邊界插入路徑：回傳 {pts, flags}，flags[j]=true 表示該點需抬到橋位高度
        // 橋位起訖點各插入「同 XY、不同旗標」的兩點，使 Z 升降為垂直動作，橋寬精確等於設定值
        export function buildTabbedPath(path, plan) {
            const cum = plan.cum, spans = plan.spans;
            const pts = [], flags = [];
            const push = (p, f) => { pts.push({ x: p.x, y: p.y }); flags.push(f); };
            push(path[0], false);
            let inside = false;
            for (let i = 0; i < path.length - 1; i++) {
                const sa = cum[i], sb = cum[i + 1];
                const A = path[i], B = path[i + 1];
                const segLen = sb - sa;
                const events = [];
                spans.forEach(sp => {
                    if (sp.s0 >= sa && sp.s0 < sb) events.push({ s: sp.s0, start: true });
                    if (sp.s1 > sa && sp.s1 <= sb) events.push({ s: sp.s1, start: false });
                });
                events.sort((a, b) => a.s - b.s);
                events.forEach(ev => {
                    const t = segLen > 1e-9 ? (ev.s - sa) / segLen : 0;
                    const P = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t };
                    if (ev.start) { push(P, false); push(P, true); inside = true; }
                    else { push(P, true); push(P, false); inside = false; }
                });
                const last = pts[pts.length - 1];
                if (Math.hypot(last.x - B.x, last.y - B.y) > 1e-6) push(B, inside);
            }
            return { pts, flags };
        }

