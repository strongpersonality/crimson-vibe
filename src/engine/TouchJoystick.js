export class TouchJoystick {
  constructor() {
    this.touchZone = document.getElementById('touch-zone');
    this.ui = document.getElementById('joystick-ui');
    this.knob = document.getElementById('joystick-knob');
    this.activeTouchId = null;
    this.originX = 0;
    this.originY = 0;
    this.maxRadius = 45;
    this.vector = { x: 0, y: 0 };
    this.keys = new Set();
    this.bindEvents();
  }

  bindEvents() {
    this.touchZone.addEventListener('touchstart', (e) => {
      if (this.activeTouchId !== null) return;
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.originX = t.clientX;
      this.originY = t.clientY;
      this.ui.style.left = `${t.clientX}px`;
      this.ui.style.top = `${t.clientY}px`;
      this.knob.style.transform = 'translate(0px, 0px)';
      this.ui.classList.remove('hidden');
    }, { passive: true });

    this.touchZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.activeTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.originX;
          const dy = t.clientY - this.originY;
          const dist = Math.hypot(dx, dy);
          const clamped = Math.min(dist, this.maxRadius);
          const angle = Math.atan2(dy, dx);
          const kx = Math.cos(angle) * clamped;
          const ky = Math.sin(angle) * clamped;
          this.knob.style.transform = `translate(${kx}px, ${ky}px)`;
          if (dist > 6) {
            this.vector.x = kx / this.maxRadius;
            this.vector.y = ky / this.maxRadius;
          } else {
            this.vector.x = 0;
            this.vector.y = 0;
          }
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.activeTouchId) this.reset();
      }
    };
    this.touchZone.addEventListener('touchend', endTouch);
    this.touchZone.addEventListener('touchcancel', endTouch);

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  reset() {
    this.activeTouchId = null;
    this.vector.x = 0;
    this.vector.y = 0;
    this.ui.classList.add('hidden');
  }

  getInput() {
    let x = this.vector.x;
    let y = this.vector.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }
}
