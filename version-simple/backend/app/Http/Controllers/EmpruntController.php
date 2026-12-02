<?php

namespace App\Http\Controllers;

use App\Models\Emprunt;
use App\Models\Livre;
use Illuminate\Http\Request;

// Ce controller s'occupe des emprunts, des retours et des pénalités.
class EmpruntController extends Controller
{
    // GET /api/emprunts
    // Renvoie tous les emprunts, avec les informations du livre emprunté.
    public function index()
    {
        // with('livre') utilise la relation du modèle Emprunt :
        // chaque emprunt contiendra aussi son livre (pour afficher le titre).
        $emprunts = Emprunt::with('livre')->get();

        return response()->json($emprunts);
    }

    // POST /api/emprunts
    // Enregistre un nouvel emprunt et enlève 1 à la quantité du livre.
    public function store(Request $request)
    {
        // Vérification des données envoyées par React
        $request->validate([
            'livre_id' => 'required',
            'nom_emprunteur' => 'required',
            'date_emprunt' => 'required|date',
            'date_retour_prevue' => 'required|date|after_or_equal:date_emprunt',
        ]);

        // On cherche le livre choisi
        $livre = Livre::find($request->livre_id);

        if ($livre == null) {
            return response()->json(['message' => 'Livre introuvable'], 404);
        }

        // Si plus aucun exemplaire n'est disponible, on refuse l'emprunt
        if ($livre->quantite <= 0) {
            return response()->json(['message' => 'Ce livre n\'est plus disponible'], 400);
        }

        // On crée l'emprunt dans la table "emprunts"
        $emprunt = Emprunt::create([
            'livre_id' => $livre->id,
            'nom_emprunteur' => $request->nom_emprunteur,
            'date_emprunt' => $request->date_emprunt,
            'date_retour_prevue' => $request->date_retour_prevue,
        ]);

        // Un exemplaire de moins dans la bibliothèque
        $livre->quantite = $livre->quantite - 1;
        $livre->save();

        return response()->json($emprunt, 201);
    }

    // PUT /api/emprunts/{id}/retour
    // Enregistre le retour du livre et calcule la pénalité de retard.
    public function retour($id)
    {
        $emprunt = Emprunt::find($id);

        if ($emprunt == null) {
            return response()->json(['message' => 'Emprunt introuvable'], 404);
        }

        // Si la date de retour réelle est déjà remplie, le livre est déjà rendu
        if ($emprunt->date_retour_reelle != null) {
            return response()->json(['message' => 'Ce livre a déjà été retourné'], 400);
        }

        // La date de retour réelle = la date d'aujourd'hui (format 2026-11-21)
        $aujourdhui = date('Y-m-d');

        // --- Calcul de la pénalité ---
        // strtotime() transforme une date en nombre de secondes.
        // La différence divisée par 86400 (secondes dans un jour) donne le nombre de jours.
        $joursDeRetard = (strtotime($aujourdhui) - strtotime($emprunt->date_retour_prevue)) / 86400;

        // Si le livre est rendu à temps, il n'y a pas de retard
        if ($joursDeRetard < 0) {
            $joursDeRetard = 0;
        }

        // 2 DH par jour de retard
        $penalite = $joursDeRetard * 2;

        // On enregistre le retour
        $emprunt->date_retour_reelle = $aujourdhui;
        $emprunt->penalite = $penalite;
        $emprunt->save();

        // Le livre revient : un exemplaire de plus
        $livre = $emprunt->livre;
        $livre->quantite = $livre->quantite + 1;
        $livre->save();

        return response()->json($emprunt);
    }
}
