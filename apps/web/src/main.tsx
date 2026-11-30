import { createRoot } from 'react-dom/client'
import App from './App'
import { getPlatform } from './platform'
import './index.css'

getPlatform().bootstrap()

const container = document.getElementById('root')
if (!container) throw new Error('Root container missing')

createRoot(container).render(<App />)
