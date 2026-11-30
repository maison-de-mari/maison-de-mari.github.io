/**
 * Телефон: куда сдвинуть лампу над гипсом по горизонтали (−1 — слева … 1 — справа), раз мыши нет.
 * Палец на экране — свет идёт за ним; иначе — наклон телефона (где браузер отдаёт его без разрешения, напр. Android)
 * и прокрутка: пока листаете, свет медленно проходит по рельефу туда-обратно.
 * Возвращает отписку. Свет при этом всегда сверху — сдвигается только влево-вправо.
 */
export function onTouchLight(cb: (x: number) => void) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  let finger: number | null = null;
  let tilt: number | null = null;
  const emit = () => {
    const sweep = Math.sin(window.scrollY / 520) * 0.75;
    if (finger !== null) cb(finger);
    else if (tilt !== null) cb(clamp(tilt / 28 + sweep * 0.3));
    else cb(sweep);
  };
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    finger = t ? clamp((t.clientX / window.innerWidth) * 2 - 1) : null;
    emit();
  };
  // gamma — наклон влево-вправо, градусы
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null) return;
    tilt = e.gamma;
    emit();
  };
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", onTouch, { passive: true });
  window.addEventListener("touchcancel", onTouch, { passive: true });
  window.addEventListener("deviceorientation", onTilt, { passive: true });
  window.addEventListener("scroll", emit, { passive: true });
  emit();
  return () => {
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", onTouch);
    window.removeEventListener("touchcancel", onTouch);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("scroll", emit);
  };
}
