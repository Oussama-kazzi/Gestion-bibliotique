// App.jsx : le composant principal.
// Il affiche le titre, les deux boutons de navigation,
// et la page choisie (Livres, Emprunts ou Adhérents).
import { useState } from 'react'
import Livres from './Livres.jsx'
import Emprunts from './Emprunts.jsx'
import Adherents from './Adherents.jsx'

function App() {
  // useState crée une variable que React "surveille".
  // Quand on change sa valeur avec setPage, React réaffiche l'écran automatiquement.
  // Au départ, on affiche la page "livres".
  const [page, setPage] = useState('livres')

  return (
    <div className="conteneur">
      <h1>Gestion de Bibliothèque</h1>

      {/* Les boutons changent simplement la valeur de "page" */}
      <div className="navigation">
        {/* La classe "actif" colore le bouton de la page affichée */}
        <button className={page === 'livres' ? 'actif' : ''} onClick={() => setPage('livres')}>
          Livres
        </button>
        <button className={page === 'emprunts' ? 'actif' : ''} onClick={() => setPage('emprunts')}>
          Emprunts
        </button>
        <button className={page === 'adherents' ? 'actif' : ''} onClick={() => setPage('adherents')}>
          Adhérents
        </button>
      </div>

      {/* On affiche le bon composant selon la valeur de "page" */}
      {page === 'livres' && <Livres />}
      {page === 'emprunts' && <Emprunts />}
      {page === 'adherents' && <Adherents />}
    </div>
  )
}

export default App
