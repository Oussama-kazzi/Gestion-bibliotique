// Livres.jsx : affiche la liste des livres, permet d'ajouter et de supprimer un livre.
import { useState, useEffect } from 'react'

// Adresse de notre API Laravel
const API = 'http://localhost:8000/api'

function Livres() {
  // La liste des livres reçue de Laravel (vide au départ)
  const [livres, setLivres] = useState([])

  // Les valeurs tapées dans le formulaire
  const [titre, setTitre] = useState('')
  const [auteur, setAuteur] = useState('')
  const [quantite, setQuantite] = useState(1)

  // Cette fonction récupère les livres depuis Laravel
  async function chargerLivres() {
    const reponse = await fetch(API + '/livres')
    const data = await reponse.json()
    setLivres(data)
  }

  // useEffect lance du code quand le composant s'affiche.
  // Le tableau vide [] veut dire : une seule fois, au début.
  useEffect(() => {
    chargerLivres()
  }, [])

  // Appelée quand on clique sur "Ajouter"
  async function ajouterLivre(e) {
    e.preventDefault() // empêche la page de se recharger

    // On envoie les données à Laravel avec la méthode POST.
    // JSON.stringify transforme l'objet JavaScript en texte JSON.
    const reponse = await fetch(API + '/livres', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ titre: titre, auteur: auteur, quantite: quantite }),
    })

    // Si Laravel renvoie une erreur, on affiche son message
    if (!reponse.ok) {
      const erreur = await reponse.json()
      alert(erreur.message)
      return
    }

    // On vide le formulaire puis on recharge la liste
    setTitre('')
    setAuteur('')
    setQuantite(1)
    chargerLivres()
  }

  // Appelée quand on clique sur "Supprimer"
  async function supprimerLivre(id) {
    if (!confirm('Voulez-vous vraiment supprimer ce livre ?')) {
      return
    }

    await fetch(API + '/livres/' + id, { method: 'DELETE' })
    chargerLivres()
  }

  return (
    <div>
      <h2>Ajouter un livre</h2>

      {/* onChange met à jour la variable à chaque lettre tapée */}
      <form onSubmit={ajouterLivre} className="formulaire">
        {/* Chaque "champ" = un label au-dessus + un input */}
        <div className="champ">
          <label>Titre</label>
          <input
            placeholder="Ex : Le Petit Prince"
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
          />
        </div>
        <div className="champ">
          <label>Auteur</label>
          <input
            placeholder="Ex : Saint-Exupéry"
            value={auteur}
            onChange={(e) => setAuteur(e.target.value)}
          />
        </div>
        <div className="champ petit">
          <label>Quantité</label>
          <input
            type="number"
            min="0"
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
          />
        </div>
        <button type="submit">Ajouter</button>
      </form>

      <h2>Liste des livres</h2>

      {/* tableau-scroll : permet de faire défiler le tableau sur petit écran */}
      <div className="tableau-scroll">
        <table>
          <thead>
            <tr>
              <th>Titre</th>
              <th>Auteur</th>
              <th className="centre">Quantité disponible</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {/* map() crée une ligne du tableau pour chaque livre */}
            {livres.map((livre) => (
              <tr key={livre.id}>
                <td data-label="Titre">{livre.titre}</td>
                <td data-label="Auteur">{livre.auteur}</td>
                <td data-label="Quantité disponible" className="centre">{livre.quantite}</td>
                <td data-label="Action">
                  <button className="rouge" onClick={() => supprimerLivre(livre.id)}>
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {livres.length === 0 && <p className="vide">Aucun livre pour le moment.</p>}
    </div>
  )
}

export default Livres
