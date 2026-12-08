<?php

namespace App\Services\Chatbot;

use Illuminate\Support\Str;

// Mode « hors ligne » de l'assistant : fonctionne sans IA (clé absente, quota atteint, service indisponible).
// Compréhension par mots-clés (français, arabe, darija en lettres latines ou arabes), puis réponses construites
// UNIQUEMENT à partir de LibraryCatalog : aucune information n'est inventée.
class RuleBasedAssistant
{
    // Mots-clés par intention. Les mots latins sont comparés au texte normalisé (sans accents),
    // les mots en écriture arabe au texte original.
    private const INTENTS = [
        'greeting' => ['bonjour', 'bonsoir', 'salut', 'salam', 'slm', 'coucou', 'hello', 'hi', 'ahlan', 'مرحبا', 'السلام', 'سلام', 'اهلا', 'أهلا'],
        'hours' => ['horaire', 'heures d ouverture', 'heure', 'ouvert', 'ouverture', 'fermeture', 'ferme', 'opening', 'waqt', 'wa9t', 'imta', 'fo9ach', 'fou9ach', 'm7lola', 'mhlola', 'مواعيد', 'ساعات', 'وقت', 'مفتوح', 'امتى', 'فوقاش', 'محلولة'],
        'membership' => ['adhesion', 'adherer', 'abonnement', 'cotisation', 'inscription', 'inscrire', 'membership', 'nsjel', 'ntsajel', 'tsjil', 'nsajal', 'اشتراك', 'انخراط', 'تسجيل', 'نسجل', 'نتسجل'],
        'penalty' => ['penalite', 'amende', 'retard', 'ghrama', 'gharama', 'ghramat', 't2khir', 't2khert', 'tkhir', 'غرامة', 'غرامات', 'تأخير', 'التأخير', 'ذعيرة'],
        'reserve' => ['reserver', 'reservation', 'reserve', 'hjez', '7jez', 'nhjez', 'n7jez', 'حجز', 'نحجز', 'احجز'],
        'loan' => ['duree', 'combien de jours', 'combien de temps', 'emprunt', 'emprunter', 'pret', 'prolong', 'modda', 'nsellef', 'nsalef', 'ntsalef', 'مدة', 'استعارة', 'نستعير', 'نسلف', 'سلف'],
        'contact' => ['adresse', 'telephone', 'contact', 'joindre', 'situee', 'localisation', 'fin kayna', 'fin jat', 'العنوان', 'الهاتف', 'فين كاينة', 'فين جات'],
    ];

    // Indices qu'on parle d'un livre (pour distinguer « livre introuvable » de « hors sujet »)
    private const BOOK_WORDS = ['livre', 'bouquin', 'ouvrage', 'roman', 'auteur', 'ecrivain', 'titre', 'disponible', 'dispo', 'exemplaire',
        'catalogue', 'lire', 'lecture', 'kitab', 'ktab', 'lktab', 'kteb', 'ktob', 'kotob', 'kayn', 'kayna', 'كتاب', 'كتب', 'الكتاب', 'رواية', 'كاتب', 'كاين', 'متوفر'];

    private const AVAILABLE_WORDS = ['disponible', 'dispo', 'kayn', 'kayna', 'kaynin', 'mawjoud', 'كاين', 'كاينة', 'متوفر', 'متاح', 'موجود'];

    private const THIS_BOOK = ['ce livre', 'cet ouvrage', 'ce bouquin', 'ce titre', 'ce roman', 'had lktab', 'had l ktab', 'had lkitab', 'had ktab', 'هاد الكتاب', 'هذا الكتاب', 'هاذ الكتاب'];

    // Mots sans valeur pour la recherche (retirés avant de chercher titre / auteur / catégorie)
    private const STOPWORDS = ['est', 'ce', 'que', 'qu', 'le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'un', 'une', 'et', 'ou', 'en', 'a', 'au', 'aux',
        'il', 'y', 'je', 'j', 'moi', 'me', 'm', 'vous', 'tu', 'on', 'nous', 'avez', 'as', 'ai', 'avoir', 'quel', 'quels', 'quelle', 'quelles', 'sont', 'sur',
        'pour', 'par', 'avec', 'dans', 'se', 'trouve', 'trouver', 'cherche', 'chercher', 'veux', 'voudrais', 'aimerais', 'donne', 'donner', 'donnez',
        'propose', 'proposez', 'proposer', 'conseille', 'conseillez', 'recommande', 'montre', 'liste', 'informations', 'information', 'infos', 'info',
        'details', 'detail', 'fiche', 'combien', 'exemplaires', 'exemplaire', 'copies', 'disponible', 'disponibles', 'dispo', 'livre', 'livres',
        'bouquin', 'bouquins', 'ouvrage', 'ouvrages', 'titre', 'auteur', 'ecrit', 'ecrits', 'bibliotheque', 'actuellement', 'encore', 'svp', 'stp',
        'merci', 'please', 'bonjour', 'salut', 'salam', 'avez-vous', 'peux', 'pouvez', 'est-ce', 'c', 'ca', 'cela', 'ici', 'chez', 'emplacement',
        'rayon', 'etagere', 'situe', 'trouve-t-il', 'tous', 'toutes', 'autres', 'autre', 'quoi', 'qui', 'comment', 'pas',
        // darija en lettres latines
        'wach', 'wech', 'kayn', 'kayna', 'kaynin', 'chi', 'chy', 'lktab', 'ktab', 'kitab', 'lkitab', 'kteb', 'ktob', 'kotob', 'lkotob', 'bghit', 'bgheet',
        'dyal', 'dial', 'fin', 'fen', 'ch7al', 'chhal', 'chal', 'mn', 'f', 'fl', 'had', 'hada', 'hadi', 'li', 'ana', 'ntoma', '3ndkom', '3andkom',
        'endkom', 'andkom', 'nsakhat', 'n9ra', 'nqra', 'mawjoud', 'mzyan', 'zwin', 'lia', 'liya', 'lya', 'ya', 'wa', 'o', 'w', 'aji', 'ach', 'chno',
        'chnou', 'achno', 'kifach', 'kidayr', 'dyali', 'lik', 'lih', 'lbibliotheque', 'maktaba', 'lmaktaba', 't', 'vous', 'moi',
    ];

    private const STOPWORDS_AR = ['واش', 'كاين', 'كاينة', 'عندكم', 'الكتاب', 'كتاب', 'كتب', 'ديال', 'ديالي', 'فين', 'بغيت', 'شي', 'هاد', 'هذا', 'في',
        'من', 'على', 'عن', 'هل', 'متوفر', 'متوفرة', 'موجود', 'شحال', 'بشحال', 'لي', 'ليا', 'نسخة', 'نسخ', 'المكتبة', 'مكتبة', 'أريد', 'اريد', 'عطيني', 'اعطني'];

    public function __construct(private LibraryCatalog $catalog) {}

    /** @return array{reply: string, books: array} */
    public function answer(string $message, ?int $contextBookId = null): array
    {
        $raw = Str::lower(trim($message));
        $norm = ' '.LibraryCatalog::normalize($message).' ';
        $info = $this->catalog->libraryInfo();

        $asksAvailability = $this->has($norm, $raw, self::AVAILABLE_WORDS) || str_contains($norm, ' ou se trouve ') || str_contains($norm, ' ou est ');
        $refersToBook = $this->has($norm, $raw, self::THIS_BOOK);

        // 1. « ce livre » : on reprend le dernier livre affiché dans la conversation
        if ($refersToBook && $contextBookId && ! $this->hasProcedureIntent($norm, $raw)) {
            if ($book = $this->catalog->bookDetails($contextBookId)) {
                return $this->bookAnswer($book, $norm);
            }
        }

        // 2. Questions sur le fonctionnement de la bibliothèque (sauf si la question vise un livre précis)
        if (! $asksAvailability || ! $this->residual($message)) {
            foreach (['membership', 'penalty', 'reserve', 'loan', 'hours', 'contact'] as $intent) {
                if ($this->has($norm, $raw, self::INTENTS[$intent])) {
                    return ['reply' => $this->ruleAnswer($intent, $info), 'books' => []];
                }
            }
        }

        $terms = $this->residual($message);

        // 3. Salutation seule
        if (! $terms && $this->has($norm, $raw, self::INTENTS['greeting'])) {
            return ['reply' => "Bonjour ! Je suis l'assistant de {$info['name']}. Demandez-moi si un livre est disponible, les livres d'un auteur ou d'une catégorie, ou comment fonctionnent les emprunts.", 'books' => []];
        }

        // 4. Question sur « ce livre » sans contexte
        if (! $terms && ($refersToBook || $asksAvailability)) {
            return ['reply' => "De quel livre parlez-vous ? Donnez-moi son titre ou son auteur, par exemple : « Est-ce que L'Étranger est disponible ? »", 'books' => []];
        }

        if (! $terms) {
            return $this->offTopic();
        }

        // 5. Livres d'un auteur : « livres de Victor Hugo », « kotob dyal Camus »
        if (preg_match('/(?:livres?|romans?|ouvrages?|oeuvres?|bouquins?|kotob|ktob|kteb|kutub|lktab|ktab|lkitab|kitab)\s+(?:de|d|dyal|dial|ecrits par|par)\s+(.+)$/', trim($norm), $m)
            || preg_match('/(?:كتب|الكتب|روايات|الكتاب|كتاب)\s+(?:ديال|د|لـ|ل)\s*(.+)$/u', $raw, $m)) {
            $who = $this->residual($m[1]) ?: $m[1];
            $found = $this->catalog->searchBooks(author: $who, availableOnly: $asksAvailability && ! $refersToBook);
            if ($found['books']) {
                return $this->listAnswer($found, 'author', $who, $asksAvailability);
            }
            // Ce n'était pas un auteur (« livres de programmation ») : on continue avec la recherche générale
        }

        // 6. Recherche générale : titre, auteur, ISBN, puis catégorie, puis orthographe approchante
        $found = $this->catalog->searchBooks($terms, limit: 6);

        // « romans disponibles » : seulement les livres qui ont un exemplaire en rayon
        if ($found['match'] === 'category' && $asksAvailability) {
            $available = $this->catalog->searchBooks(category: $terms, availableOnly: true, limit: 6);
            if (! $available['books']) {
                return ['reply' => "Aucun livre de la catégorie « {$terms} » n'est disponible en ce moment. Vous pouvez réserver un titre depuis sa fiche dans le catalogue.", 'books' => []];
            }
            $found = ['match' => 'category'] + $available;
        }

        return match ($found['match']) {
            'exact' => $this->isSingleTitle($found, $terms)
                ? $this->bookAnswer($this->catalog->bookDetails($found['books'][0]['id']), $norm)
                : $this->listAnswer($found, 'search', $terms, false),
            'category' => $this->listAnswer($found, 'category', $terms, $asksAvailability),
            'similar' => $this->similarAnswer($found, $terms, $norm),
            default => $this->has($norm, $raw, self::BOOK_WORDS) || $asksAvailability
                ? $this->notFound($terms)
                : $this->offTopic(),
        };
    }

    // ---------- Réponses ----------

    private function ruleAnswer(string $intent, array $i): string
    {
        $c = $i['currency'];

        return match ($intent) {
            'hours' => "Horaires de {$i['name']} :\n{$i['opening_hours']}",
            'membership' => "L'adhésion coûte {$i['membership_fee']} {$c} et elle est valable {$i['membership_duration_months']} mois.\n{$i['how_to_register']}",
            'penalty' => "En cas de retard, la pénalité est de {$i['daily_penalty_rate']} {$c} par jour et par livre. Un livre perdu est facturé {$i['lost_book_fee']} {$c}. Au-delà de {$i['max_unpaid_penalties_before_block']} {$c} de pénalités impayées, les nouveaux emprunts sont bloqués.",
            'reserve' => "Pour réserver un livre : {$i['how_to_reserve']}",
            'loan' => "Un emprunt dure {$i['loan_duration_days']} jours, avec au maximum {$i['max_active_loans']} livres en même temps. {$i['how_to_borrow']}\nProlongation : {$i['how_to_extend']}",
            'contact' => "{$i['name']} se trouve au {$i['address']}.\nTéléphone : {$i['phone']} · E-mail : {$i['email']}",
        };
    }

    private function bookAnswer(?array $b, string $norm): array
    {
        if (! $b) {
            return $this->notFound('ce livre');
        }
        $lines = ['« '.$b['title'].' »'.($b['authors'] ? ' '.$this->of(implode(', ', $b['authors'])) : '')
            .' ('.implode(', ', array_filter([$b['category'], $b['year']])).').'];

        $lines[] = $this->availabilitySentence($b);
        if ($b['available_copies'] > 0) {
            $where = $b['available_locations'] ?: array_filter([$b['shelf_location']]);
            if ($where) {
                $lines[] = 'Emplacement : rayon '.implode(', ', $where).'.';
            }
        }
        if (str_contains($norm, ' information') || str_contains($norm, ' detail') || str_contains($norm, ' fiche')) {
            $lines[] = implode(' · ', array_filter([$b['publisher'] ? 'Éditeur : '.$b['publisher'] : null, $b['pages'] ? $b['pages'].' pages' : null,
                $b['language'] ? 'Langue : '.$b['language'] : null, $b['isbn'] ? 'ISBN '.$b['isbn'] : null]));
            if ($b['description']) {
                $lines[] = $b['description'];
            }
        }

        return ['reply' => implode("\n", $lines), 'books' => [$this->card($b)]];
    }

    // « de Victor Hugo », « d'Albert Camus »
    private function of(string $name): string
    {
        return preg_match('/^[aeiouyhAEIOUYHÉÈÂÎÔ]/u', $name) ? "d'".$name : 'de '.$name;
    }

    private function availabilitySentence(array $b): string
    {
        if ($b['total_copies'] === 0) {
            return "Ce livre n'a actuellement aucun exemplaire en circulation.";
        }
        if ($b['available_copies'] > 0) {
            return "Disponible : {$b['available_copies']} exemplaire(s) sur {$b['total_copies']}.";
        }
        $s = "Aucun exemplaire disponible pour le moment ({$b['total_copies']} exemplaire(s), tous empruntés ou réservés).";
        if ($b['next_expected_return']) {
            $s .= ' Prochain retour prévu le '.date('d/m/Y', strtotime($b['next_expected_return'])).'.';
        }
        if ($b['reservation_queue'] > 0) {
            $s .= " {$b['reservation_queue']} personne(s) en file d'attente.";
        }

        return $s.' Vous pouvez le réserver depuis sa fiche (connexion adhérent).';
    }

    private function listAnswer(array $found, string $kind, string $terms, bool $availableOnly): array
    {
        $count = $found['total'];
        $what = match ($kind) {
            'author' => "de « {$terms} »",
            'category' => "dans la catégorie « {$terms} »",
            default => "pour « {$terms} »",
        };
        $shown = count($found['books']);
        $reply = "{$count} livre(s)".($availableOnly ? ' disponible(s) ' : ' ').$what
            .($count > $shown ? " : voici les {$shown} premiers." : ' :')
            .' Ouvrez une carte pour voir la fiche du livre.';

        // Titres, auteurs, disponibilités et rayons sont affichés dans les cartes sous le message
        return ['reply' => $reply, 'books' => array_map(fn ($b) => $this->card($b), $found['books'])];
    }

    private function similarAnswer(array $found, string $terms, string $norm): array
    {
        if (count($found['books']) === 1 || $this->isSingleTitle($found, $terms)) {
            $answer = $this->bookAnswer($this->catalog->bookDetails($found['books'][0]['id']), $norm);
            $answer['reply'] = "Je n'ai pas trouvé exactement « {$terms} », mais je pense que vous cherchez :\n".$answer['reply'];

            return $answer;
        }

        return [
            'reply' => "Je n'ai pas trouvé exactement « {$terms} ». Vouliez-vous dire l'un de ces livres ?",
            'books' => array_map(fn ($b) => $this->card($b), $found['books']),
        ];
    }

    private function notFound(string $terms): array
    {
        $categories = collect($this->catalog->categories())->where('books', '>', 0)->pluck('name')->take(8)->implode(', ');

        return ['reply' => "Je ne trouve aucun livre correspondant à « {$terms} » dans le catalogue de la bibliothèque. Vérifiez l'orthographe ou essayez avec l'auteur. Catégories disponibles : {$categories}.", 'books' => []];
    }

    private function offTopic(): array
    {
        return ['reply' => "Je suis l'assistant de la bibliothèque : je peux vous renseigner sur les livres (disponibilité, auteurs, catégories, emplacement) et sur le fonctionnement de la bibliothèque (adhésion, emprunts, réservations, pénalités, horaires). Je ne peux pas répondre aux autres questions.", 'books' => []];
    }

    // Carte affichée par l'interface : uniquement des données publiques du livre
    public function card(array $b): array
    {
        return collect($b)->only(['id', 'title', 'isbn', 'authors', 'category', 'year', 'available_copies', 'total_copies', 'shelf_location', 'cover_url', 'url'])->all();
    }

    // ---------- Analyse du texte ----------

    private function hasProcedureIntent(string $norm, string $raw): bool
    {
        return $this->has($norm, $raw, [...self::INTENTS['reserve'], ...self::INTENTS['loan']]);
    }

    private function has(string $norm, string $raw, array $words): bool
    {
        foreach ($words as $w) {
            // « l? » : accepte l'article collé de la darija (« lghrama », « lmaktaba »)
            if (preg_match('/\p{Arabic}/u', $w) ? str_contains($raw, $w) : preg_match('/\bl?'.preg_quote($w, '/').'/', $norm)) {
                return true;
            }
        }

        return false;
    }

    // Ce qui reste de la question une fois retirés les mots outils : le titre, l'auteur ou le thème cherché.
    public function residual(string $message): string
    {
        // Un titre entre guillemets est pris tel quel
        if (preg_match('/[«"“]\s*([^»"”]{2,100})\s*[»"”]/u', $message, $m)) {
            return trim($m[1]);
        }
        $words = preg_split('/[\s\'’?!.,;:()\-]+/u', Str::lower($message), -1, PREG_SPLIT_NO_EMPTY);
        $keep = array_filter($words, function ($w) {
            if (in_array($w, self::STOPWORDS_AR, true)) {
                return false;
            }
            $n = LibraryCatalog::normalize($w);

            return $n !== '' && ! in_array($n, self::STOPWORDS, true) && ! in_array(str_replace(' ', '-', $n), self::STOPWORDS, true);
        });

        return trim(implode(' ', $keep));
    }

    // La recherche désigne-t-elle un seul livre (titre saisi en entier ou presque) ?
    private function isSingleTitle(array $found, string $terms): bool
    {
        if (count($found['books']) === 1) {
            return true;
        }
        $t = LibraryCatalog::normalize($terms);
        $title = LibraryCatalog::normalize($found['books'][0]['title']);

        return $title === $t || (strlen($t) >= 6 && str_contains($title, $t) && strlen($t) >= 0.6 * strlen($title));
    }
}
