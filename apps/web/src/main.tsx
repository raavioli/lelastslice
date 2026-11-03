import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CampusMap } from './CampusMap'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CampusMap />
  </StrictMode>,
)
