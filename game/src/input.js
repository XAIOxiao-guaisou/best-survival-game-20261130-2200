// Emberfall Vale — keyboard and mouse, turned into one intent per frame.
// One job: listen to the page, hand the loop a plain object.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, rightClicked: false };
  const pressed = new Set(); // keys hit since the last read, consumed once

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
    if (e.button === 2) mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Read the frame's intent and clear the one-shot flags.
  function read(camera, viewScale) {
    const intent = {
      up: keys.has('w') || keys.has('arrowup'),
      down: keys.has('s') || keys.has('arrowdown'),
      left: keys.has('a') || keys.has('arrowleft'),
      right: keys.has('d') || keys.has('arrowright'),
      attack: mouse.clicked,
      interact: pressed.has('e'),
      craftToggle: pressed.has('c'),
      mute: pressed.has('m'),
      restart: pressed.has('r'),
      pause: pressed.has('p'),
      aimX: camera.x + mouse.x / viewScale,
      aimY: camera.y + mouse.y / viewScale,
      place: null,
      cancelPlace: mouse.rightClicked,
      clickX: mouse.x / viewScale,
      clickY: mouse.y / viewScale,
      clicked: mouse.clicked,
      craftKey: null,
      eatKey: null,
    };
    if (mouse.clicked) intent.place = { x: intent.aimX, y: intent.aimY };
    for (let i = 1; i <= 8; i += 1) {
      if (pressed.has(String(i))) { intent.craftKey = i; intent.eatKey = i; }
    }
    mouse.clicked = false;
    mouse.rightClicked = false;
    pressed.clear();
    return intent;
  }

  return { read, mouse, keys };
}
