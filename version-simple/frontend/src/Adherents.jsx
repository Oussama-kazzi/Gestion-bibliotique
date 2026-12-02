// Adherents.jsx : gestion des adhérents (membres de la bibliothèque).
// On peut ajouter, modifier, supprimer et renouveler un adhérent.
import { useState, useEffect } from 'react'

const API = 'http://localhost:8000/api'

// La date d'aujourd'hui au format "2026-11-21" (fuseau horaire de l'ordinateur)
const aujourdhui = new Date().toLocaleDateString('en-CA')

// Ajoute un an à une date "AAAA-MM-JJ" (ex : "2026-01-21" devient "2027-01-21")
function plusUnAn(date) {
  if (!date) {
    return ''
  }
  const annee = Number(date.slice(0, 4)) + 1
  let reste = date.slice(4) // "-MM-JJ"
  if (reste === '-02-29') {
    reste = '-02-28' // le 29 février n'existe pas l'année suivante
  }
  return annee + reste
}

// Un formulaire vide (utilisé au départ et après chaque ajout).
// L'expiration est remplie automatiquement : inscription + 1 an.
const formulaireVide = {
  numero_carte: '',
  nom: '',
  prenom: '',
  telephone: '',
  date_inscription: aujourdhui,
  date_expiration: plusUnAn(aujourdhui),
}

function Adherents() {
  const [adherents, setAdherents] = useState([])

  // Toutes les valeurs du formulaire sont dans un seul objet
  const [form, setForm] = useState(formulaireVide)

  // null = on ajoute un adhérent ; un nombre = l'id de l'adhérent qu'on modifie
  const [idModifie, setIdModifie] = useState(null)

  async function chargerAdherents() {
    const reponse = await fetch(API + '/adherents')
    const data = await reponse.json()
    setAdherents(data)
  }

  useEffect(() => {
    chargerAdherents()
  }, [])

  // Met à jour un seul champ du formulaire (ex : changerChamp('nom', 'Alami'))
  function changerChamp(nomChamp, valeur) {
    if (nomChamp === 'date_inscription') {
      // Quand on change l'inscription, l'expiration devient automatiquement +1 an
      setForm({ ...form, date_inscription: valeur, date_expiration: plusUnAn(valeur) })
    } else {
      setForm({ ...form, [nomChamp]: valeur })
    }
  }

  // Appelée quand on clique sur "Ajouter" ou "Enregistrer"
  async function envoyerFormulaire(e) {
    e.preventDefault()

    // Ajout = POST /adherents ; modification = PUT /adherents/{id}
    let url = API + '/adherents'
    let methode = 'POST'
    if (idModifie !== null) {
      url = API + '/adherents/' + idModifie
      methode = 'PUT'
    }

    const reponse = await fetch(url, {
      method: methode,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(form),
    })

    if (!reponse.ok) {
      const erreur = await reponse.json()
      alert(erreur.message)
      return
    }

    annulerModification()
    chargerAdherents()
  }

  // Remplit le formulaire avec les informations de l'adhérent choisi
  function commencerModification(adherent) {
    setIdModifie(adherent.id)
    setForm({
      numero_carte: adherent.numero_carte,
      nom: adherent.nom,
      prenom: adherent.prenom,
      telephone: adherent.telephone,
      date_inscription: adherent.date_inscription,
      date_expiration: adherent.date_expiration,
    })
  }

  // Vide le formulaire et revient en mode "ajout"
  function annulerModification() {
    setIdModifie(null)
    setForm(formulaireVide)
  }

  async function supprimerAdherent(id) {
    if (!confirm('Voulez-vous vraiment supprimer cet adhérent ?')) {
      return
    }

    await fetch(API + '/adherents/' + id, { method: 'DELETE' })
    chargerAdherents()
  }

  // Demande une nouvelle date d'expiration et l'envoie à Laravel
  async function renouveler(adherent) {
    // Proposition : un an après la date d'expiration actuelle
    const proposition = plusUnAn(adherent.date_expiration)

    const nouvelleDate = prompt("Nouvelle date d'expiration (AAAA-MM-JJ) :", proposition)
    if (!nouvelleDate) {
      return // l'utilisateur a cliqué sur "Annuler"
    }

    const reponse = await fetch(API + '/adherents/' + adherent.id + '/renouveler', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ date_expiration: nouvelleDate }),
    })

    if (!reponse.ok) {
      const erreur = await reponse.json()
      alert(erreur.message)
      return
    }

    chargerAdherents()
  }

  return (
    <div>
      <h2>{idModifie === null ? 'Ajouter un adhérent' : 'Modifier un adhérent'}</h2>

      <form onSubmit={envoyerFormulaire} className="formulaire">
        <div className="champ">
          <label>Numéro de carte</label>
          <input
            placeholder="Ex : A001"
            value={form.numero_carte}
            onChange={(e) => changerChamp('numero_carte', e.target.value)}
          />
        </div>
        <div className="champ">
          <label>Nom</label>
          <input value={form.nom} onChange={(e) => changerChamp('nom', e.target.value)} />
        </div>
        <div className="champ">
          <label>Prénom</label>
          <input value={form.prenom} onChange={(e) => changerChamp('prenom', e.target.value)} />
        </div>
        <div className="champ">
          <label>Téléphone</label>
          <input
            placeholder="Ex : 0612345678"
            value={form.telephone}
            onChange={(e) => changerChamp('telephone', e.target.value)}
          />
        </div>
        <div className="champ">
          <label>Date d'inscription</label>
          <input
            type="date"
            value={form.date_inscription}
            onChange={(e) => changerChamp('date_inscription', e.target.value)}
          />
        </div>
        <div className="champ">
          <label>Date d'expiration</label>
          <input
            type="date"
            value={form.date_expiration}
            onChange={(e) => changerChamp('date_expiration', e.target.value)}
          />
        </div>

        <button type="submit">{idModifie === null ? 'Ajouter' : 'Enregistrer'}</button>
        {/* Le bouton "Annuler" apparaît seulement pendant une modification */}
        {idModifie !== null && (
          <button type="button" className="secondaire" onClick={annulerModification}>
            Annuler
          </button>
        )}
      </form>

      <h2>Liste des adhérents</h2>

      <div className="tableau-scroll">
        <table>
          <thead>
            <tr>
              <th>N° de carte</th>
              <th>Nom et prénom</th>
              <th>Téléphone</th>
              <th>Inscription</th>
              <th>Expiration</th>
              <th className="centre">Statut</th>
              <th className="centre">Actions</th>
            </tr>
          </thead>
          <tbody>
            {adherents.map((adherent) => (
              <tr key={adherent.id}>
                <td data-label="N° de carte">{adherent.numero_carte}</td>
                <td data-label="Nom et prénom">{adherent.nom} {adherent.prenom}</td>
                <td data-label="Téléphone">{adherent.telephone}</td>
                <td data-label="Inscription">{adherent.date_inscription}</td>
                <td data-label="Expiration">{adherent.date_expiration}</td>
                <td data-label="Statut" className="centre">
                  {/* Statut calculé : les dates "AAAA-MM-JJ" se comparent comme du texte */}
                  {adherent.date_expiration >= aujourdhui ? (
                    <span className="badge rendu">Actif</span>
                  ) : (
                    <span className="badge expire">Expiré</span>
                  )}
                </td>
                <td data-label="Actions">
                  <div className="actions">
                    <button className="secondaire" onClick={() => commencerModification(adherent)}>
                      Modifier
                    </button>
                    <button onClick={() => renouveler(adherent)}>Renouveler</button>
                    <button className="rouge" onClick={() => supprimerAdherent(adherent.id)}>
                      Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {adherents.length === 0 && <p className="vide">Aucun adhérent pour le moment.</p>}
    </div>
  )
}

export default Adherents
