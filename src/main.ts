import './style.css'
import { Game } from './game/game'

const prevent = (event: Event) => event.preventDefault()
document.addEventListener('gesturestart', prevent)
document.addEventListener('dblclick', prevent)
document.addEventListener('contextmenu', prevent)
document.addEventListener(
  'touchmove',
  (event) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('.home-screen, .modal, .map-screen')) return
    event.preventDefault()
  },
  { passive: false },
)

new Game()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js')
  })
}
