// ASCII Map Generator Library
const AsciiMapGenerator = (function () {
  
  // Label vocab for requested categories
  const LABEL_SETS = {
    ENEMY: ["ENEMY", "FOE", "HOSTILE", "OPFOR", "ADVERSARY"],
    ALLY: ["ALLY", "FRIEND", "FRIENDLY", "PARTNER", "COHORT"],
    SUSPECT: ["SUSPECT", "UNKNOWN", "MYSTERY", "QUERY", "SHADOW"],
    TARGET: ["TARGET", "OBJECTIVE", "MARK", "GOAL", "AIM"]
  };

  // --- Noise helpers for better topography ---
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function hash2i(x, y, seed = 1337) {
    // 32-bit integer hash -> [0,1)
    let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (seed | 0) * 700001;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = (n ^ (n >>> 16)) >>> 0;
    return n / 4294967296; // 0..1
  }
  function valueNoise2D(x, y, seed = 1337) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const v00 = hash2i(xi, yi, seed);
    const v10 = hash2i(xi + 1, yi, seed);
    const v01 = hash2i(xi, yi + 1, seed);
    const v11 = hash2i(xi + 1, yi + 1, seed);
    const u = smooth(xf), v = smooth(yf);
    const x1 = lerp(v00, v10, u);
    const x2 = lerp(v01, v11, u);
    return lerp(x1, x2, v);
  }
  function fbm(x, y, oct = 5, lac = 2.0, gain = 0.5, seed = 1337) {
    let amp = 1.0, freq = 1.0, sum = 0.0, norm = 0.0;
    for (let i = 0; i < oct; i++) {
      sum += valueNoise2D(x * freq, y * freq, seed + i * 17) * amp;
      norm += amp;
      amp *= gain;
      freq *= lac;
    }
    return sum / Math.max(1e-6, norm); // 0..1
  }
  function fbmRidged(x, y, oct = 4, lac = 2.0, gain = 0.5, seed = 9331) {
    // Turn value-noise into ridges: ridge = 1 - |2n-1|
    let amp = 1.0, freq = 1.0, sum = 0.0, norm = 0.0;
    for (let i = 0; i < oct; i++) {
      const n = fbm(x * freq, y * freq, 1, 2.0, 0.5, seed + i * 29); // single octave value
      const ridge = 1.0 - Math.abs(2.0 * n - 1.0);
      sum += ridge * ridge * amp; // square to sharpen
      norm += amp;
      amp *= gain;
      freq *= lac;
    }
    return sum / Math.max(1e-6, norm);
  }

  function measureCharSize(preElement) {
    const probe = document.createElement('span');
    probe.textContent = 'M';
    probe.style.visibility = 'hidden';
    probe.style.position = 'absolute';
    probe.style.whiteSpace = 'pre';
    probe.style.font = getComputedStyle(preElement).font;
    preElement.appendChild(probe);
    const rect = probe.getBoundingClientRect();
    preElement.removeChild(probe);
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    return { w, h };
  }

  function sizeToGrid(container, preElement) {
    const paddingX = parseFloat(getComputedStyle(preElement).paddingLeft) + parseFloat(getComputedStyle(preElement).paddingRight);
    const paddingY = parseFloat(getComputedStyle(preElement).paddingTop) + parseFloat(getComputedStyle(preElement).paddingBottom);
    const innerW = container.clientWidth - paddingX;
    const innerH = container.clientHeight - paddingY;
    const { w: cw, h: ch } = measureCharSize(preElement);
    const cols = Math.max(20, Math.floor(innerW / cw));
    const rows = Math.max(20, Math.floor(innerH / ch));
    return { rows, cols };
  }

  function createGrid(rows, cols, fill = 0) {
    const g = new Array(rows);
    for (let r = 0; r < rows; r++) {
      g[r] = new Array(cols);
      for (let c = 0; c < cols; c++) g[r][c] = fill;
    }
    return g;
  }

  function generateHeight(rows, cols, seedA, seedB) {
    const g = createGrid(rows, cols, 0);
    // world scaling: how many major features across the map
    const scale = 3.0;
    // center for island mask
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
    const maxd = Math.sqrt(cx * cx + cy * cy) || 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c / cols - 0.5) * scale;
        const ny = (r / rows - 0.5) * scale;
        const base = fbm(nx, ny, 5, 2.0, 0.5, seedA);
        const ridge = fbmRidged(nx * 1.7, ny * 1.7, 4, 2.0, 0.5, seedB);
        let h = base * 0.75 + ridge * 0.45 - 0.25; // combine and bias
        // island mask
        const dx = c - cx, dy = r - cy;
        const dist = Math.sqrt(dx * dx + dy * dy) / maxd; // 0..1
        const mask = Math.max(0, 1 - Math.pow(dist, 1.6));
        h = h * mask + 0.05 * mask;
        // shape beaches and peaks
        h = Math.max(0, Math.min(1, h));
        h = Math.pow(h, 1.05); // gentle gamma
        g[r][c] = h;
      }
    }
    return g;
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function valueToChar(v) {
    // simple palette from deep water to mountains
    if (v < 0.28) return '~';        // deep water
    if (v < 0.36) return '.';        // shore
    if (v < 0.52) return ',';        // plains/sand
    if (v < 0.68) return '+';        // grass/forest
    if (v < 0.85) return '^';        // hills
    return 'A';                      // mountains/snow
  }

  function renderChars(values) {
    const rows = values.length, cols = values[0].length;
    const chars = createGrid(rows, cols, ' ');
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        chars[r][c] = valueToChar(values[r][c]);
      }
    }
    return chars;
  }

  function placeCities(chars, values, count = 8) {
    const rows = chars.length, cols = chars[0].length;
    const cities = [];
    const minDist = Math.floor(Math.min(rows, cols) / 8) || 6;
    let attempts = 0, placed = 0, maxAttempts = count * 200;

    while (placed < count && attempts < maxAttempts) {
      attempts++;
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);
      if (values[r][c] < 0.6) continue; // prefer land
      let ok = true;
      for (const [rr, cc] of cities) {
        const d = Math.abs(rr - r) + Math.abs(cc - c);
        if (d < minDist) { ok = false; break; }
      }
      if (!ok) continue;
      chars[r][c] = '#';
      cities.push([r, c]);
      placed++;
    }
  }

  function placeLabels(chars, values, categories = ["ENEMY", "ALLY", "SUSPECT", "TARGET"]) {
    const rows = chars.length, cols = chars[0].length;
    // Track cells used by labels to avoid overlap; cities remain visible
    const used = createGrid(rows, cols, false);

    function attemptPlace(category, word, minAvg = 0.52) {
      const maxAttempts = 400;
      for (let a = 0; a < maxAttempts; a++) {
        const horizontal = Math.random() < 0.5;
        if (horizontal) {
          const r = Math.floor(Math.random() * rows);
          const maxC = cols - word.length;
          if (maxC <= 0) return false; // too narrow
          const c0 = Math.floor(Math.random() * (maxC + 1));
          // Check suitability: mostly land and not overlapping
          let ok = true, acc = 0;
          for (let i = 0; i < word.length; i++) {
            const cc = c0 + i;
            if (chars[r][cc] === '#' || used[r][cc]) { ok = false; break; }
            acc += values[r][cc];
          }
          if (!ok) continue;
          const avg = acc / word.length;
          if (avg < minAvg) continue; // prefer land-ish
          // Place
          for (let i = 0; i < word.length; i++) {
            const cc = c0 + i;
            chars[r][cc] = word[i];
            used[r][cc] = true;
          }
          return true;
        } else {
          const c = Math.floor(Math.random() * cols);
          const maxR = rows - word.length;
          if (maxR <= 0) return false; // too short
          const r0 = Math.floor(Math.random() * (maxR + 1));
          let ok = true, acc = 0;
          for (let i = 0; i < word.length; i++) {
            const rr = r0 + i;
            if (chars[rr][c] === '#' || used[rr][c]) { ok = false; break; }
            acc += values[rr][c];
          }
          if (!ok) continue;
          const avg = acc / word.length;
          if (avg < minAvg) continue;
          for (let i = 0; i < word.length; i++) {
            const rr = r0 + i;
            chars[rr][c] = word[i];
            used[rr][c] = true;
          }
          return true;
        }
      }
      return false;
    }

    let placedCount = 0;
    for (const cat of categories) {
      const list = LABEL_SETS[cat] || [cat];
      const word = list[Math.floor(Math.random() * list.length)];
      if (attemptPlace(cat, word, 0.52)) placedCount++;
    }

    // Ensure at least one label gets placed: try shortest synonyms with relaxed constraints
    if (placedCount === 0) {
      const all = [];
      for (const cat of Object.keys(LABEL_SETS)) {
        for (const w of LABEL_SETS[cat]) all.push({ cat, w });
      }
      all.sort((a, b) => a.w.length - b.w.length); // shortest first (easier to place)
      for (const { cat, w } of all) {
        if (attemptPlace(cat, w, 0.0)) { placedCount = 1; break; }
      }
    }

    return placedCount;
  }

  // Public API: draw map into a given container div
  function drawMap(containerDiv, options = {}) {
    if (!containerDiv) {
      console.error('AsciiMapGenerator.drawMap: containerDiv is required');
      return;
    }

    const { color = '#e6e6e6' } = options; // default light text

    // Ensure container has a <pre> child for rendering
    let pre = containerDiv.querySelector('pre.ascii-map');
    if (!pre) {
      pre = document.createElement('pre');
      pre.className = 'ascii-map';
      containerDiv.appendChild(pre);
    }
    
    // Apply color
    pre.style.color = color;

    const { rows, cols } = sizeToGrid(containerDiv, pre);
    // Randomize seeds so each draw produces a different map
    const seedA = (Math.random() * 1e9) | 0;
    const seedB = (Math.random() * 1e9) | 0;
    const values = generateHeight(rows, cols, seedA, seedB);
    const chars = renderChars(values);
    // sprinkle a few cities
    placeCities(chars, values, Math.max(4, Math.floor((rows * cols) / 800)));
    // add requested labels on land
    placeLabels(chars, values);

    // Plain text rendering (B/W only)
    const lines = new Array(rows);
    for (let r = 0; r < rows; r++) lines[r] = chars[r].join('');
    pre.textContent = lines.join('\n');
  }

  // Auto-regenerate when container size changes
  const observedContainers = new WeakMap();

  function enableAutoResize(containerDiv, options = {}) {
    if (observedContainers.has(containerDiv)) return; // already observing

    const observer = new ResizeObserver(() => {
      drawMap(containerDiv, options);
    });
    observer.observe(containerDiv);
    observedContainers.set(containerDiv, { observer, options });
  }

  function disableAutoResize(containerDiv) {
    const data = observedContainers.get(containerDiv);
    if (data) {
      data.observer.disconnect();
      observedContainers.delete(containerDiv);
    }
  }

  return {
    drawMap,
    enableAutoResize,
    disableAutoResize
  };
})();
