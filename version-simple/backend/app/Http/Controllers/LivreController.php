<?php

namespace App\Http\Controllers;

use App\Models\Livre;
use Illuminate\Http\Request;

// Ce controller s'occupe des livres : lister, ajouter, supprimer.
// Chaque fonction répond à une route définie dans routes/api.php
class LivreController extends Controller
{
    // GET /api/livres
    // Renvoie la liste de tous les livres (au format JSON) à React.
    public function index()
    {
        // Livre::all() = SELECT * FROM livres
        $livres = Livre::all();

        return response()->json($livres);
    }

    // POST /api/livres
    // Ajoute un nouveau livre avec les données envoyées par le formulaire React.
    public function store(Request $request)
    {
        // On vérifie que les champs sont bien remplis.
        // Si une règle n'est pas respectée, Laravel renvoie une erreur 422 automatiquement.
        $request->validate([
            'titre' => 'required',
            'auteur' => 'required',
            'quantite' => 'required|integer|min:0',
        ]);

        // Livre::create() = INSERT INTO livres ...
        $livre = Livre::create([
            'titre' => $request->titre,
            'auteur' => $request->auteur,
            'quantite' => $request->quantite,
        ]);

        // 201 = "créé avec succès"
        return response()->json($livre, 201);
    }

    // DELETE /api/livres/{id}
    // Supprime le livre qui a cet id.
    public function destroy($id)
    {
        // Livre::find($id) = SELECT * FROM livres WHERE id = $id
        $livre = Livre::find($id);

        // Si le livre n'existe pas, on renvoie une erreur 404
        if ($livre == null) {
            return response()->json(['message' => 'Livre introuvable'], 404);
        }

        $livre->delete();

        return response()->json(['message' => 'Livre supprimé']);
    }
}
