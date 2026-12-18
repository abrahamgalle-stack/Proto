# Proto
Creacion de videojuego perosnal, para distracciones y entretenimiento

## Grieta
Juego de bloques que caen en un escenario de festival de techno melódico (eclipse, láseres, público que baila al ritmo).
Abre `grieta/index.html` con un servidor local (por ejemplo `python3 -m http.server` dentro de `grieta/`), porque usa módulos de JavaScript.

- `js/game.js`: reglas, piezas (incluye punto y ángulo), combos, misiones y clímax
- `js/audio.js`: 4 pistas originales de techno melódico sintetizadas, efectos, y carga de canción propia con detección de ritmo
- `js/stage3d.js`: escenario 3D con WebGL (Three.js) y resplandor: 9 mundos, uno por acto
- `js/stage.js`: escenario 2D de respaldo si no hay WebGL
- `js/main.js`: dibujo del tablero, controles y unión de todo

### Música
`grieta/data/tracks.json` guarda el ritmo (BPM y desfase) y los segundos de cada drop de las canciones analizadas, sin el audio.
El jugador carga sus canciones con "Cargar mis canciones"; se guardan en su navegador. Si una canción está en la lista, el éxtasis llega en sus drops reales; si no, el ritmo se detecta en vivo y el éxtasis llega al llenar la carga. Sin canciones suena la música sintetizada original.
