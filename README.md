# ASCII Map Generator

A lightweight, dependency-free JavaScript library that generates procedural ASCII maps (islands, cities, tactical labels) and renders them into any HTML container. Auto-regenerates on resize and adapts to any viewport size.

## Features

- Procedural terrain using multi-octave noise (fBm + ridged) with island masking
- Cities and tactical labels (ENEMY, ALLY, SUSPECT, TARGET synonyms)
- Pure black-and-white ASCII rendering
- Auto-regenerates when container resizes
- Zero dependencies, pure vanilla JS

## Usage

### As a library in your project

1. Include `main.js` in your HTML:
   ```html
   <script src="main.js"></script>
   ```

2. Create a container div and initialize the map:
   ```html
   <div id="mapContainer" style="width: 800px; height: 600px;"></div>
   <script>
     const container = document.getElementById('mapContainer');
     AsciiMapGenerator.drawMap(container);
     AsciiMapGenerator.enableAutoResize(container);
   </script>
   ```

### API

#### `AsciiMapGenerator.drawMap(containerDiv, options)`

Generates and renders a new ASCII map into the given container.

- **Parameters:**
  - `containerDiv` (HTMLElement): The container div where the map will be rendered.
  - `options` (Object, optional): Configuration options
    - `color` (string): Text color for the map. Default: `'#e6e6e6'` (light gray)
- **Returns:** `void`
- **Notes:** 
  - Creates a `<pre class="ascii-map">` child if one doesn't exist.
  - Automatically sizes the grid to fit the container dimensions.
  - Each call generates a new random map.

**Example:**
```javascript
// Default color
AsciiMapGenerator.drawMap(container);

// Custom color
AsciiMapGenerator.drawMap(container, { color: '#00ff00' }); // green text
```

#### `AsciiMapGenerator.enableAutoResize(containerDiv, options)`

Enables automatic map regeneration when the container is resized (uses `ResizeObserver`).

- **Parameters:**
  - `containerDiv` (HTMLElement): The container to observe.
  - `options` (Object, optional): Same options as `drawMap` (e.g., `{ color: '#fff' }`)
- **Returns:** `void`

**Example:**
```javascript
AsciiMapGenerator.enableAutoResize(container, { color: '#0ff' });
```

#### `AsciiMapGenerator.disableAutoResize(containerDiv)`

Stops observing the container for resize events.

- **Parameters:**
  - `containerDiv` (HTMLElement): The container to stop observing.
- **Returns:** `void`

### Styling

The library creates a `<pre class="ascii-map">` element. You can style it with CSS:

```css
.ascii-map {
  font-family: ui-monospace, monospace;
  font-size: 12px;
  line-height: 12px;
  color: #e6e6e6;
  background: #111;
  padding: 6px;
}
```

See `style.css` for a full-viewport example.

## Demo

Open `index.html` in your browser to see a full-viewport demo that auto-regenerates on window resize.

## Terrain & Labels

- **Terrain characters:**
  - `~` deep water
  - `.` shore
  - `,` plains/sand
  - `+` forest/grass
  - `^` hills
  - `A` mountains
  - `#` city marker

- **Labels:** At least one tactical label per map, using synonyms:
  - ENEMY: ENEMY, FOE, HOSTILE, OPFOR, ADVERSARY
  - ALLY: ALLY, FRIEND, FRIENDLY, PARTNER, COHORT
  - SUSPECT: SUSPECT, UNKNOWN, MYSTERY, QUERY, SHADOW
  - TARGET: TARGET, OBJECTIVE, MARK, GOAL, AIM

## License

Public domain / MIT (choose your preference).