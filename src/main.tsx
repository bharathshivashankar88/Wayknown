import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './lib/returning.ts'
import './lib/install.ts'
import './lib/steps.ts'
import App from './App.tsx'

// the address of the backdrop depends on where the site is served from
for (const side of ['left', 'right']) document.documentElement.style.setProperty(`--chart-${side}`, `url(${import.meta.env.BASE_URL}art/home/chart-${side}.webp)`)

// a short buzz with every icon that shakes, where the phone can (Android; iPhones don't offer it to websites)
document.addEventListener('click', (e) => {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && (e.target as Element).closest?.('.tabs a, .atlas a, .five-game, .emblems label, .ask-mark, .earth li button')) navigator.vibrate?.(18)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
