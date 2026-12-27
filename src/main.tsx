import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './lib/returning.ts'
import './lib/install.ts'
import App from './App.tsx'

// the address of the backdrop depends on where the site is served from
document.documentElement.style.setProperty('--world', `url(${import.meta.env.BASE_URL}art/world-faint.webp)`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
