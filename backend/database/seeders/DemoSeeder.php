<?php

namespace Database\Seeders;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\Member;
use App\Models\Publisher;
use App\Models\Role;
use App\Models\User;
use App\Notifications\LibraryNotification;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Données de démonstration (DÉVELOPPEMENT UNIQUEMENT — ne jamais utiliser en production).
 * Le seeder n'efface rien : il s'arrête si les comptes de démonstration existent déjà.
 *
 * Comptes : admin@bibliohub.ma / Admin@2026
 *           bibliothecaire1@bibliohub.ma (2, 3) / Biblio@2026
 *           adherent@bibliohub.ma (et les 29 autres adhérents) / Adherent@2026
 */
class DemoSeeder extends Seeder
{
    private const CATEGORIES = [
        'Romans classiques' => 'Les grands romans qui ont marqué la littérature.',
        'Littérature française' => 'Romans et récits d\'auteurs français du XXe et XXIe siècle.',
        'Littérature marocaine' => 'Auteurs marocains d\'expression française.',
        'Littérature étrangère' => 'Romans du monde entier traduits en français.',
        'Science-fiction' => 'Futurs possibles, robots et voyages spatiaux.',
        'Fantastique' => 'Mondes imaginaires, magie et quêtes épiques.',
        'Policier & thriller' => 'Enquêtes, suspense et mystères.',
        'Jeunesse' => 'Lectures pour les enfants et les adolescents.',
        'Histoire' => 'Essais et synthèses historiques.',
        'Philosophie' => 'Grands textes et initiations à la philosophie.',
        'Sciences' => 'Vulgarisation scientifique.',
        'Informatique' => 'Programmation, algorithmes et génie logiciel.',
        'Poésie' => 'Recueils de poèmes.',
        'Biographies' => 'Vies et témoignages.',
        'Développement personnel' => 'Livres pour mieux vivre et apprendre.',
    ];

    private const FIRST_NAMES = ['Youssef', 'Salma', 'Mehdi', 'Imane', 'Omar', 'Khadija', 'Ayoub', 'Hiba', 'Hamza', 'Zineb',
        'Anas', 'Meryem', 'Karim', 'Nadia', 'Rachid', 'Sara', 'Adam', 'Lina', 'Ilyas', 'Houda', 'Bilal', 'Fatima Zahra',
        'Amine', 'Soukaina', 'Othmane', 'Kenza', 'Reda', 'Asmae', 'Taha', 'Ghita'];

    private const LAST_NAMES = ['El Amrani', 'Bennani', 'Alaoui', 'Tazi', 'Idrissi', 'Berrada', 'Chraibi', 'El Fassi', 'Benjelloun',
        'Lahlou', 'Ouazzani', 'Sqalli', 'Kettani', 'Naciri', 'Bouzidi', 'Amrani', 'Haddad', 'Ziani', 'Mansouri', 'Belkadi',
        'Rami', 'Saidi', 'Filali', 'Cherkaoui', 'Daoudi', 'Essaadi', 'Hajji', 'Jabri', 'Mouline', 'Tahiri'];

    private const CITIES = ['Casablanca', 'Rabat', 'Mohammedia', 'Salé', 'Témara'];

    public function run(): void
    {
        if (User::where('email', 'admin@bibliohub.ma')->exists()) {
            $this->command?->warn('Les données de démonstration sont déjà présentes : rien à faire.');

            return;
        }

        mt_srand(2026); // données reproductibles
        $today = Carbon::today();

        DB::transaction(function () use ($today) {
            // ---- Personnel ----
            $admin = User::create(['role_id' => Role::idFor(User::ADMIN), 'name' => 'Nabil Elbokhary', 'email' => 'admin@bibliohub.ma',
                'phone' => '0661000001', 'password' => 'Admin@2026', 'email_verified_at' => now()]);
            $librarians = collect([['Noureddine Achbili', 1], ['Oussama Kazzi', 2], ['Samira Ouali', 3]])->map(fn ($l) => User::create([
                'role_id' => Role::idFor(User::LIBRARIAN), 'name' => $l[0], 'email' => "bibliothecaire{$l[1]}@bibliohub.ma",
                'phone' => '066100001'.$l[1], 'password' => 'Biblio@2026', 'email_verified_at' => now(),
            ]));

            // ---- Catalogue ----
            $categories = collect(self::CATEGORIES)->map(fn ($desc, $name) => Category::firstOrCreate(['name' => $name], ['description' => $desc]));
            $books = collect();
            foreach (require __DIR__.'/data/books.php' as $i => [$title, $authors, $cat, $pub, $year, $isbn, $pages, $lang, $desc]) {
                $book = Book::updateOrCreate(['isbn' => $isbn], [
                    'title' => $title,
                    'category_id' => $categories[$cat]->id,
                    'publisher_id' => Publisher::firstOrCreate(['name' => $pub], ['country' => in_array($pub, ['Pearson', 'Addison-Wesley', 'MIT Press']) ? 'États-Unis' : 'France'])->id,
                    'published_at' => $year ? sprintf('%04d-01-01', $year) : null,
                    'language' => $lang, 'description' => $desc, 'pages' => $pages,
                    'shelf_location' => sprintf('%s-%02d', strtoupper(substr(Str::slug($cat), 0, 3)), ($i % 12) + 1),
                ]);
                $book->authors()->sync(collect(explode('|', $authors))->map(fn ($a) => Author::firstOrCreate(['name' => trim($a)])->id));
                // Dates de création réparties sur l'année : la section « Nouveautés » a du sens
                DB::table('books')->where('id', $book->id)->update(['created_at' => $today->copy()->subDays(mt_rand(0, 365))]);
                $books->push($book);
            }

            // ---- Exemplaires (2 ou 3 par livre) ----
            $copies = [];
            foreach ($books as $book) {
                $n = mt_rand(2, 3);
                for ($k = 1; $k <= $n; $k++) {
                    $id = DB::table('book_copies')->insertGetId([
                        'book_id' => $book->id, 'inventory_number' => 'TMP'.Str::random(10), 'barcode' => 'TMP'.Str::random(10),
                        'condition' => ['neuf', 'bon', 'bon', 'bon', 'moyen'][mt_rand(0, 4)],
                        'acquired_at' => $today->copy()->subDays(mt_rand(380, 2000)), 'location' => $book->shelf_location,
                        'status' => 'disponible', 'created_at' => now(), 'updated_at' => now(),
                    ]);
                    DB::table('book_copies')->where('id', $id)->update([
                        'inventory_number' => sprintf('INV-2026-%06d', $id), 'barcode' => sprintf('BH%08d', $id),
                    ]);
                    $copies[] = ['id' => $id, 'book_id' => $book->id];
                }
            }

            // ---- Adhérents ----
            $members = collect();
            for ($i = 0; $i < 30; $i++) {
                $first = self::FIRST_NAMES[$i];
                $last = self::LAST_NAMES[$i];
                $email = $i === 0 ? 'adherent@bibliohub.ma' : Str::slug($first.'.'.$last, '.').'@exemple.ma';
                $registered = $today->copy()->subDays(mt_rand(20, 360));
                $expires = $registered->copy()->addYear();
                if (in_array($i, [27, 28])) {
                    $registered = $today->copy()->subDays(mt_rand(400, 500));
                    $expires = $registered->copy()->addYear(); // adhésions expirées
                }
                $user = User::create(['role_id' => Role::idFor(User::MEMBER), 'name' => "{$first} {$last}", 'email' => $email,
                    'phone' => '06'.mt_rand(10000000, 79999999), 'password' => 'Adherent@2026', 'email_verified_at' => now(),
                    'is_active' => $i !== 29]);
                $member = Member::create([
                    'user_id' => $user->id, 'membership_number' => 'TMP-'.$i, 'first_name' => $first, 'last_name' => $last,
                    'phone' => $user->phone, 'address' => mt_rand(1, 120).', rue '.['des Orangers', 'Ibn Sina', 'Al Massira', 'Hassan II', 'Moulay Youssef'][mt_rand(0, 4)].', '.self::CITIES[mt_rand(0, 4)],
                    'registered_at' => $registered, 'expires_at' => $expires, 'status' => $i === 29 ? 'suspendu' : 'actif',
                ]);
                $member->update(['membership_number' => sprintf('BH-%06d', $member->id)]);
                DB::table('members')->where('id', $member->id)->update(['created_at' => $registered]);
                DB::table('subscriptions')->insert(['member_id' => $member->id, 'starts_at' => $registered, 'ends_at' => $expires,
                    'amount' => 100, 'type' => 'inscription', 'created_by' => $librarians[mt_rand(0, 2)]->id,
                    'created_at' => $registered, 'updated_at' => $registered]);
                $members->push($member);
            }
            $demo = $members[0];
            $validMembers = $members->slice(0, 27)->values(); // adhérents actifs et à jour

            // ---- Historique d'emprunts (exemplaire par exemplaire, sans chevauchement) ----
            $penaltyStatuses = ['payee', 'payee', 'payee', 'impayee', 'partielle', 'annulee'];
            foreach ($copies as $idx => $copy) {
                if ($idx % 5 === 4) {
                    continue; // certains exemplaires ne sont jamais empruntés
                }
                $start = $today->copy()->subDays(mt_rand(330, 365));
                while ($start->lt($today->copy()->subDays(40))) {
                    $member = $validMembers[mt_rand(0, $validMembers->count() - 1)];
                    $due = $start->copy()->addDays(14);
                    $late = mt_rand(1, 10) <= 2 ? mt_rand(1, 9) : 0;      // 20 % de retours en retard
                    $returned = $late ? $due->copy()->addDays($late) : $start->copy()->addDays(mt_rand(3, 14));
                    $loanId = DB::table('loans')->insertGetId([
                        'member_id' => $member->id, 'book_copy_id' => $copy['id'], 'librarian_id' => $librarians[mt_rand(0, 2)]->id,
                        'borrowed_at' => $start, 'due_at' => $due, 'returned_at' => $returned, 'status' => 'retourne',
                        'daily_penalty_rate' => 5, 'return_condition' => 'bon', 'created_at' => $start, 'updated_at' => $returned,
                    ]);
                    if ($late) {
                        $status = $penaltyStatuses[mt_rand(0, count($penaltyStatuses) - 1)];
                        $amount = $late * 5;
                        $paid = ['payee' => $amount, 'partielle' => min($amount - 5, 10), 'impayee' => 0, 'annulee' => 0][$status];
                        $penaltyId = DB::table('penalties')->insertGetId([
                            'member_id' => $member->id, 'loan_id' => $loanId, 'type' => 'retard', 'days_late' => $late,
                            'amount' => $amount, 'paid_amount' => max(0, $paid), 'status' => $paid <= 0 && $status === 'partielle' ? 'impayee' : $status,
                            'cancel_reason' => $status === 'annulee' ? 'Retard justifié (hospitalisation)' : null,
                            'cancelled_by' => $status === 'annulee' ? $admin->id : null,
                            'created_at' => $returned, 'updated_at' => $returned,
                        ]);
                        if ($paid > 0) {
                            DB::table('payments')->insert([
                                'penalty_id' => $penaltyId, 'amount' => $paid, 'method' => ['especes', 'carte', 'especes'][mt_rand(0, 2)],
                                'reference' => 'PAY-'.$returned->format('Ymd').'-'.strtoupper(Str::random(6)),
                                'received_by' => $librarians[mt_rand(0, 2)]->id, 'paid_at' => $returned->copy()->addHours(mt_rand(1, 48)),
                                'created_at' => $returned, 'updated_at' => $returned,
                            ]);
                        }
                    }
                    $start = $returned->copy()->addDays(mt_rand(5, 60));
                }
            }

            // ---- Emprunts en cours et en retard ----
            $free = collect($copies)->shuffle()->values();
            $pos = 0;
            $openPerMember = [];
            $makeOpenLoan = function (Member $member, int $daysAgo) use (&$free, &$pos, &$openPerMember, $today, $librarians) {
                $copy = $free[$pos++];
                $borrowed = $today->copy()->subDays($daysAgo);
                $due = $borrowed->copy()->addDays(14);
                DB::table('loans')->insert([
                    'member_id' => $member->id, 'book_copy_id' => $copy['id'], 'librarian_id' => $librarians[mt_rand(0, 2)]->id,
                    'borrowed_at' => $borrowed, 'due_at' => $due, 'status' => $due->lt($today) ? 'en_retard' : 'en_cours',
                    'daily_penalty_rate' => 5, 'created_at' => $borrowed, 'updated_at' => $borrowed,
                ]);
                DB::table('book_copies')->where('id', $copy['id'])->update(['status' => 'emprunte']);
                $openPerMember[$member->id] = ($openPerMember[$member->id] ?? 0) + 1;

                return $copy;
            };
            // Adhérent de démonstration : un emprunt bientôt à rendre, un récent
            $makeOpenLoan($demo, 12);
            $makeOpenLoan($demo, 3);
            for ($i = 0; $i < 24; $i++) {                       // 24 emprunts en cours (dont 3 aujourd'hui)
                $member = $validMembers[1 + ($i % 20)];
                $makeOpenLoan($member, $i < 3 ? 0 : mt_rand(1, 13));
            }
            for ($i = 0; $i < 8; $i++) {                        // 8 emprunts en retard
                $makeOpenLoan($validMembers[21 + ($i % 6)], mt_rand(16, 35));
            }

            // ---- Réservations ----
            $reserved = collect();
            $remaining = $free->slice($pos)->values();
            // 3 réservations "disponibles" (exemplaire mis de côté), dont une pour l'adhérent de démonstration
            foreach ([$demo, $validMembers[5], $validMembers[9]] as $k => $member) {
                $copy = $remaining[$k];
                DB::table('book_copies')->where('id', $copy['id'])->update(['status' => 'reserve']);
                DB::table('reservations')->insert([
                    'member_id' => $member->id, 'book_id' => $copy['book_id'], 'book_copy_id' => $copy['id'], 'status' => 'disponible',
                    'reserved_at' => now()->subDays(4 + $k), 'available_at' => now()->subDays(1), 'pickup_deadline' => $today->copy()->addDays(2),
                    'processed_by' => $librarians[0]->id, 'created_at' => now()->subDays(4 + $k), 'updated_at' => now()->subDay(),
                ]);
                $reserved->push($copy['book_id']);
            }
            // Réservations en attente / validées sur des livres entièrement empruntés (file d'attente)
            $borrowedBooks = DB::table('book_copies')->select('book_id')->groupBy('book_id')
                ->havingRaw("SUM(CASE WHEN status = 'disponible' THEN 1 ELSE 0 END) = 0")->pluck('book_id');
            $queueBooks = $borrowedBooks->isNotEmpty() ? $borrowedBooks->take(4) : collect([$copies[0]['book_id']]);
            $r = 0;
            foreach ($queueBooks as $bookId) {
                foreach ([12, 14, 16] as $offset) {
                    $member = $validMembers[($offset + $r) % 27];
                    $hasIt = DB::table('loans')->join('book_copies', 'book_copies.id', '=', 'loans.book_copy_id')
                        ->where('loans.member_id', $member->id)->where('book_copies.book_id', $bookId)->whereIn('loans.status', ['en_cours', 'en_retard'])->exists();
                    if ($hasIt || $member->id === $demo->id) {
                        continue;
                    }
                    DB::table('reservations')->insert([
                        'member_id' => $member->id, 'book_id' => $bookId, 'status' => $offset === 16 ? 'en_attente' : 'confirmee',
                        'reserved_at' => now()->subDays(10 - $offset / 4 + $r), 'processed_by' => $offset === 16 ? null : $librarians[1]->id,
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                }
                $r++;
            }
            // Historique : quelques réservations terminées, annulées et expirées
            foreach (['terminee', 'terminee', 'annulee', 'expiree', 'terminee'] as $k => $status) {
                $book = $books[($k * 13) % $books->count()];
                DB::table('reservations')->insert([
                    'member_id' => $validMembers[$k + 2]->id, 'book_id' => $book->id, 'status' => $status,
                    'reserved_at' => now()->subDays(60 + $k * 10), 'available_at' => now()->subDays(55 + $k * 10),
                    'pickup_deadline' => $today->copy()->subDays(52 + $k * 10), 'cancel_reason' => $status === 'annulee' ? 'Annulée par l\'adhérent' : null,
                    'created_at' => now()->subDays(60 + $k * 10), 'updated_at' => now()->subDays(50 + $k * 10),
                ]);
            }

            // ---- Quelques exemplaires en maintenance / perdus / archivés ----
            $last = $remaining->slice(3, 6)->values();
            foreach (['maintenance', 'maintenance', 'maintenance', 'perdu', 'perdu', 'archive'] as $k => $status) {
                DB::table('book_copies')->where('id', $last[$k]['id'])->where('status', 'disponible')->update(['status' => $status, 'condition' => 'abime']);
            }

            // ---- Pénalité impayée et favoris pour l'adhérent de démonstration ----
            $demoLoan = DB::table('loans')->where('member_id', $demo->id)->where('status', 'retourne')->orderBy('id')->first();
            if ($demoLoan) {
                DB::table('penalties')->updateOrInsert(['loan_id' => $demoLoan->id], [
                    'member_id' => $demo->id, 'type' => 'retard', 'days_late' => 3, 'amount' => 15, 'paid_amount' => 0, 'status' => 'impayee',
                    'created_at' => now()->subDays(20), 'updated_at' => now()->subDays(20),
                ]);
            }
            foreach ($books->shuffle()->take(5) as $book) {
                DB::table('favorites')->insertOrIgnore(['member_id' => $demo->id, 'book_id' => $book->id, 'created_at' => now(), 'updated_at' => now()]);
            }
        });

        // ---- Notifications (en dehors de la transaction ; écrites directement en base, sans e-mail) ----
        $demo = Member::where('membership_number', '!=', '')->whereHas('user', fn ($q) => $q->where('email', 'adherent@bibliohub.ma'))->first();
        $notifications = [
            ['inscription', 'Bienvenue !', "Votre inscription est confirmée. Votre numéro d'adhérent est {$demo->membership_number}.", '/espace/carte', 30],
            ['emprunt', 'Emprunt confirmé', 'Votre emprunt a bien été enregistré. Bonne lecture !', '/espace/emprunts', 12],
            ['reservation_disponible', 'Votre livre est disponible', 'Le livre que vous avez réservé vous attend à l\'accueil pendant 3 jours.', '/espace/reservations', 1],
            ['rappel', 'Retour à prévoir', 'Pensez à rendre votre livre avant la date prévue.', '/espace/emprunts', 0],
        ];
        foreach ($notifications as [$kind, $title, $message, $link, $daysAgo]) {
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(), 'type' => LibraryNotification::class, 'notifiable_type' => User::class,
                'notifiable_id' => $demo->user_id, 'data' => json_encode(compact('kind', 'title', 'message', 'link'), JSON_UNESCAPED_UNICODE),
                'read_at' => $daysAgo > 5 ? now()->subDays($daysAgo - 1) : null,
                'created_at' => now()->subDays($daysAgo), 'updated_at' => now()->subDays($daysAgo),
            ]);
        }
        $admin = User::where('email', 'admin@bibliohub.ma')->first();
        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(), 'type' => LibraryNotification::class, 'notifiable_type' => User::class, 'notifiable_id' => $admin->id,
            'data' => json_encode(['kind' => 'info', 'title' => 'Données de démonstration', 'message' => 'Les données de démonstration ont été chargées.', 'link' => '/admin'], JSON_UNESCAPED_UNICODE),
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->command?->info('Données de démonstration créées.');
    }
}
