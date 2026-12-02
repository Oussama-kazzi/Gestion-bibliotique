// Emprunts.jsx : permet d'emprunter un livre, de le retourner,
// et affiche la liste des emprunts avec les pénalités de retard.
import { useState, useEffect } from 'react'

const API = 'http://localhost:8000/api'

// La date d'aujourd'hui au format "2026-11-21" (utilisée comme valeur par défaut)
const aujourdhui = new Date().toISOString().slice(0, 10)

function Emprunts() {
  const [emprunts, setEmprunts] = useState([])
  const [livres, setLivres] = useState([]) // pour la liste déroulante des livres
  const [adherents, setAdherents] = useState([]) // pour la liste déroulante des emprunteurs

  // Les valeurs du formulaire
  const [livreId, setLivreId] = useState('')
  const [nom, setNom] = useState('')
  const [dateEmprunt, setDateEmprunt] = useState(aujourdhui)
  const [dateRetourPrevue, setDateRetourPrevue] = useState('')

  // Récupère les emprunts depuis Laravel
  async function chargerEmprunts() {
    const reponse = await fetch(API + '/emprunts')
    const data = await reponse.json()
    setEmprunts(data)
  }

  // Récupère les livres depuis Laravel (pour choisir le livre à emprunter)
  async function chargerLivres() {
    const reponse = await fetch(API + '/livres')
    const data = await reponse.json()
    setLivres(data)
  }

  // Récupère les adhérents depuis Laravel (pour choisir l'emprunteur)
  async function chargerAdherents() {
    const reponse = await fetch(API + '/adherents')
    const data = await reponse.json()
    setAdherents(data)
  }

  // Au premier affichage de la page, on charge les trois listes
  useEffect(() => {
    chargerEmprunts()
    chargerLivres()
    chargerAdherents()
  }, [])

  // Appelée quand on clique sur "Emprunter"
  async function emprunter(e) {
    e.preventDefault()

    const reponse = await fetch(API + '/emprunts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        livre_id: livreId,
        nom_emprunteur: nom,
        date_emprunt: dateEmprunt,
        date_retour_prevue: dateRetourPrevue,
      }),
    })

    // Exemple d'erreur : livre plus disponible, champ vide...
    if (!reponse.ok) {
      const erreur = await reponse.json()
      alert(erreur.message)
      return
    }

    setNom('')
    setDateRetourPrevue('')
    chargerEmprunts()
    chargerLivres() // la quantité du livre a changé
  }

  // Appelée quand on clique sur "Retourner".
  // Laravel enregistre la date d'aujourd'hui et calcule la pénalité.
  async function retourner(id) {
    const reponse = await fetch(API + '/emprunts/' + id + '/retour', {
      method: 'PUT',
      headers: { Accept: 'application/json' },
    })

    if (!reponse.ok) {
      const erreur = await reponse.json()
      alert(erreur.message)
      return
    }

    const emprunt = await reponse.json()
    if (emprunt.penalite > 0) {
      alert('Livre rendu en retard : pénalité de ' + emprunt.penalite + ' DH')
    }

    chargerEmprunts()
    chargerLivres()
  }

  return (
    <div>
      <h2>Nouvel emprunt</h2>

      <form onSubmit={emprunter} className="formulaire">
        {/* Liste déroulante : une option par livre */}
        <div className="champ">
          <label>Livre</label>
          <select value={livreId} onChange={(e) => setLivreId(e.target.value)}>
            <option value="">-- Choisir un livre --</option>
            {livres.map((livre) => (
              <option key={livre.id} value={livre.id}>
                {livre.titre} ({livre.quantite} dispo)
              </option>
            ))}
          </select>
        </div>

        <div className="champ">
          <label>Emprunteur</label>
          {/* On choisit un adhérent : son nom complet est envoyé comme nom de l'emprunteur.
              Un adhérent expiré est grisé (disabled) : il ne peut pas emprunter. */}
          <select value={nom} onChange={(e) => setNom(e.target.value)}>
            <option value="">-- Choisir un adhérent --</option>
            {adherents.map((adherent) => (
              <option
                key={adherent.id}
                value={adherent.nom + ' ' + adherent.prenom}
                disabled={adherent.date_expiration < aujourdhui}
              >
                {adherent.nom} {adherent.prenom} ({adherent.numero_carte})
                {adherent.date_expiration < aujourdhui ? ' - expiré' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="champ">
          <label>Date d'emprunt</label>
          <input type="date" value={dateEmprunt} onChange={(e) => setDateEmprunt(e.target.value)} />
        </div>

        <div className="champ">
          <label>Retour prévu</label>
          <input
            type="date"
            value={dateRetourPrevue}
            onChange={(e) => setDateRetourPrevue(e.target.value)}
          />
        </div>

        <button type="submit">Emprunter</button>
      </form>

      <h2>Liste des emprunts</h2>
      <p className="info">Pénalité : 2 DH par jour de retard.</p>

      <div className="tableau-scroll">
        <table>
          <thead>
            <tr>
              <th>Livre</th>
              <th>Emprunteur</th>
              <th>Date d'emprunt</th>
              <th>Retour prévu</th>
              <th>Retour réel</th>
              <th className="centre">Pénalité</th>
              <th className="centre">Action</th>
            </tr>
          </thead>
          <tbody>
            {emprunts.map((emprunt) => (
              <tr key={emprunt.id}>
                {/* emprunt.livre existe grâce à with('livre') dans Laravel */}
                <td data-label="Livre">{emprunt.livre.titre}</td>
                <td data-label="Emprunteur">{emprunt.nom_emprunteur}</td>
                <td data-label="Date d'emprunt">{emprunt.date_emprunt}</td>
                <td data-label="Retour prévu">{emprunt.date_retour_prevue}</td>
                {/* Si date_retour_reelle est vide, le livre n'est pas encore rendu */}
                <td data-label="Retour réel">
                  {emprunt.date_retour_reelle ? (
                    emprunt.date_retour_reelle
                  ) : (
                    <span className="badge attente">Pas encore rendu</span>
                  )}
                </td>
                {/* La pénalité s'affiche en rouge si elle est supérieure à 0 */}
                <td data-label="Pénalité" className={emprunt.penalite > 0 ? 'centre penalite' : 'centre'}>
                  {emprunt.penalite} DH
                </td>
                <td data-label="Action" className="centre">
                  {/* Le bouton "Retourner" s'affiche seulement si le livre n'est pas rendu */}
                  {emprunt.date_retour_reelle ? (
                    <span className="badge rendu">Rendu</span>
                  ) : (
                    <button onClick={() => retourner(emprunt.id)}>Retourner</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {emprunts.length === 0 && <p className="vide">Aucun emprunt pour le moment.</p>}
    </div>
  )
}

export default Emprunts
