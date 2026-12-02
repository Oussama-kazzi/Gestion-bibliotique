<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

// Reprise des données de la première version (tables livres, adherents, emprunts).
// Les anciennes tables ne sont PAS supprimées : elles restent disponibles en lecture.
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('livres')) {
            return;
        }

        $now = now();
        $categoryId = DB::table('categories')->insertGetId([
            'name' => 'Non classé', 'slug' => 'non-classe',
            'description' => 'Livres repris de la première version', 'created_at' => $now, 'updated_at' => $now,
        ]);

        // 1. Adhérents -> users + members
        $memberIds = [];
        if (Schema::hasTable('adherents')) {
            foreach (DB::table('adherents')->get() as $a) {
                $memberIds[mb_strtolower(trim($a->nom.' '.$a->prenom))] = $this->createMember(
                    $a->prenom, $a->nom, $a->telephone, $a->date_inscription, $a->date_expiration, 'ANC-'.$a->numero_carte
                );
            }
        }

        // 2. Livres -> books + book_copies
        $copiesByLivre = [];
        foreach (DB::table('livres')->get() as $livre) {
            $authorId = DB::table('authors')->where('name', $livre->auteur)->value('id')
                ?? DB::table('authors')->insertGetId(['name' => $livre->auteur, 'created_at' => $now, 'updated_at' => $now]);

            $bookId = DB::table('books')->insertGetId([
                'title' => $livre->titre,
                'isbn' => 'ANC-'.str_pad((string) $livre->id, 6, '0', STR_PAD_LEFT),
                'category_id' => $categoryId,
                'language' => 'Français',
                'created_at' => $livre->created_at ?? $now,
                'updated_at' => $now,
            ]);
            DB::table('book_author')->insert(['book_id' => $bookId, 'author_id' => $authorId]);

            // Exemplaires = quantité disponible + exemplaires actuellement empruntés
            $enCours = DB::table('emprunts')->where('livre_id', $livre->id)->whereNull('date_retour_reelle')->count();
            $total = max(0, (int) $livre->quantite) + $enCours;
            for ($i = 1; $i <= $total; $i++) {
                $copiesByLivre[$livre->id][] = DB::table('book_copies')->insertGetId([
                    'book_id' => $bookId,
                    'inventory_number' => sprintf('INV-ANC-%04d-%02d', $livre->id, $i),
                    'barcode' => sprintf('BH-ANC-%04d-%02d', $livre->id, $i),
                    'condition' => 'bon',
                    'status' => 'disponible',
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
        }

        // 3. Emprunts -> loans (+ pénalités)
        foreach (DB::table('emprunts')->orderBy('id')->get() as $e) {
            $key = mb_strtolower(trim($e->nom_emprunteur));
            if (! isset($memberIds[$key])) {
                $parts = explode(' ', trim($e->nom_emprunteur), 2);
                $memberIds[$key] = $this->createMember(
                    $parts[1] ?? '-', $parts[0], null, $e->date_emprunt, now()->addYear()->toDateString(), null
                );
            }
            $copies = $copiesByLivre[$e->livre_id] ?? [];
            $returned = $e->date_retour_reelle !== null;
            // Emprunt en cours : on prend un exemplaire encore libre ; rendu : le premier exemplaire
            $copyId = $returned
                ? ($copies[0] ?? null)
                : DB::table('book_copies')->whereIn('id', $copies)->where('status', 'disponible')->value('id');
            if ($copyId === null) {
                continue;
            }

            $status = $returned ? 'retourne' : ($e->date_retour_prevue < now()->toDateString() ? 'en_retard' : 'en_cours');
            $loanId = DB::table('loans')->insertGetId([
                'member_id' => $memberIds[$key],
                'book_copy_id' => $copyId,
                'borrowed_at' => $e->date_emprunt,
                'due_at' => $e->date_retour_prevue,
                'returned_at' => $e->date_retour_reelle,
                'status' => $status,
                'daily_penalty_rate' => 2, // taux de la première version
                'created_at' => $e->created_at ?? $now, 'updated_at' => $now,
            ]);
            if (! $returned) {
                DB::table('book_copies')->where('id', $copyId)->update(['status' => 'emprunte']);
            }
            if ($e->penalite > 0) {
                DB::table('penalties')->insert([
                    'member_id' => $memberIds[$key], 'loan_id' => $loanId, 'type' => 'retard',
                    'days_late' => intdiv((int) $e->penalite, 2), 'amount' => $e->penalite,
                    'status' => 'impayee', 'created_at' => $now, 'updated_at' => $now,
                ]);
            }
        }
    }

    // Crée un compte utilisateur (mot de passe aléatoire) et la fiche adhérent associée.
    private function createMember(string $prenom, string $nom, ?string $tel, $inscrit, $expire, ?string $numero): int
    {
        $now = now();
        $slug = Str::slug($prenom.'.'.$nom, '.') ?: 'adherent';
        $email = $slug.'@ancien.bibliohub.local';
        $n = 1;
        while (DB::table('users')->where('email', $email)->exists()) {
            $email = $slug.(++$n).'@ancien.bibliohub.local';
        }

        $userId = DB::table('users')->insertGetId([
            'role_id' => 3, 'name' => trim($prenom.' '.$nom), 'email' => $email, 'phone' => $tel,
            'password' => Hash::make(Str::random(32)), 'created_at' => $now, 'updated_at' => $now,
        ]);

        $memberId = DB::table('members')->insertGetId([
            'user_id' => $userId,
            'membership_number' => 'TMP-'.$userId,
            'first_name' => $prenom, 'last_name' => $nom, 'phone' => $tel,
            'registered_at' => $inscrit, 'expires_at' => $expire, 'status' => 'actif',
            'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('members')->where('id', $memberId)->update([
            'membership_number' => $numero ?? sprintf('BH-%06d', $memberId),
        ]);

        return $memberId;
    }

    public function down(): void
    {
        // Les données reprises restent dans les nouvelles tables (suppression manuelle si besoin).
    }
};
