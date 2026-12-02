// Point de départ de React : on affiche le composant App dans la div "root" de index.html
import { createRoot } from 'react-dom/client'
import './App.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
