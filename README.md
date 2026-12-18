# Proto
Creacion de videojuego perosnal, para distracciones y entretenimiento

## Grieta
Juego de bloques que caen en un escenario de festival de techno melódico (eclipse, láseres, público que baila al ritmo).
Abre `grieta/index.html` con un servidor local (por ejemplo `python3 -m http.server` dentro de `grieta/`), porque usa módulos de JavaScript.

- `js/game.js`: reglas, piezas (incluye punto y ángulo), combos, misiones y clímax
- `js/audio.js`: música techno melódica y efectos sintetizados
- `js/stage3d.js`: escenario 3D con WebGL (Three.js) y resplandor: túnel, metrópolis, cristal, galaxia y portal, uno por acto
- `js/stage.js`: escenario 2D de respaldo si no hay WebGL
- `js/main.js`: dibujo del tablero, controles y unión de todo
