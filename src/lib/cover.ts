/**
 * Страница закрыта непрозрачным окном (окно аромата): витрина, снег и рельеф под ним не видны —
 * не рисуем их, пока окно открыто.
 */
let covered = false;
const subs = new Set<(c: boolean) => void>();

export const isCovered = () => covered;

export function setCovered(c: boolean) {
  if (c === covered) return;
  covered = c;
  subs.forEach((f) => f(c));
}

export function onCovered(f: (c: boolean) => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
