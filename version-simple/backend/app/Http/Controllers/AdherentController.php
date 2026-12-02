<?php

namespace App\Http\Controllers;

use App\Models\Adherent;
use Illuminate\Http\Request;

// Ce controller s'occupe des adhérents : lister, ajouter, modifier, supprimer, renouveler.
class AdherentController extends Controller
{
    // GET /api/adherents
    public function index()
    {
        return response()->json(Adherent::all());
    }

    // POST /api/adherents
    public function store(Request $request)
    {
        $request->validate([
            // unique:adherents = le numéro ne doit pas déjà exister dans la table
            'numero_carte' => 'required|unique:adherents',
            'nom' => 'required',
            'prenom' => 'required',
            'telephone' => 'required',
            'date_inscription' => 'required|date',
            'date_expiration' => 'required|date|after_or_equal:date_inscription',
        ], [
            'numero_carte.unique' => 'Ce numéro de carte existe déjà',
        ]);

        $adherent = Adherent::create($request->only([
            'numero_carte', 'nom', 'prenom', 'telephone', 'date_inscription', 'date_expiration',
        ]));

        return response()->json($adherent, 201);
    }

    // PUT /api/adherents/{id}
    // Modifie toutes les informations d'un adhérent.
    public function update(Request $request, $id)
    {
        $adherent = Adherent::find($id);

        if ($adherent == null) {
            return response()->json(['message' => 'Adhérent introuvable'], 404);
        }

        $request->validate([
            // On ignore l'adhérent lui-même : il peut garder son propre numéro
            'numero_carte' => 'required|unique:adherents,numero_carte,' . $id,
            'nom' => 'required',
            'prenom' => 'required',
            'telephone' => 'required',
            'date_inscription' => 'required|date',
            'date_expiration' => 'required|date|after_or_equal:date_inscription',
        ], [
            'numero_carte.unique' => 'Ce numéro de carte existe déjà',
        ]);

        $adherent->update($request->only([
            'numero_carte', 'nom', 'prenom', 'telephone', 'date_inscription', 'date_expiration',
        ]));

        return response()->json($adherent);
    }

    // PUT /api/adherents/{id}/renouveler
    // Change seulement la date d'expiration.
    public function renouveler(Request $request, $id)
    {
        $adherent = Adherent::find($id);

        if ($adherent == null) {
            return response()->json(['message' => 'Adhérent introuvable'], 404);
        }

        $request->validate([
            'date_expiration' => 'required|date|after_or_equal:' . $adherent->date_inscription,
        ]);

        $adherent->date_expiration = $request->date_expiration;
        $adherent->save();

        return response()->json($adherent);
    }

    // DELETE /api/adherents/{id}
    public function destroy($id)
    {
        $adherent = Adherent::find($id);

        if ($adherent == null) {
            return response()->json(['message' => 'Adhérent introuvable'], 404);
        }

        $adherent->delete();

        return response()->json(['message' => 'Adhérent supprimé']);
    }
}
