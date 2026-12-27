export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

export function wrapAngle(diff: number): number {
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx
  const dz = az - bz
  return dx * dx + dz * dz
}

export function setText(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value
}

export function setHidden(node: HTMLElement, hidden: boolean): void {
  if (node.hidden !== hidden) node.hidden = hidden
}

export function setWidth(node: HTMLElement, value: string): void {
  if (node.style.width !== value) node.style.width = value
}
