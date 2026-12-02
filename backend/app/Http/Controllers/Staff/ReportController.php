<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\BookCopy;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Payment;
use App\Models\Penalty;
use App\Models\Reservation;
use App\Support\Settings;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

// Rapports avec filtre de dates. Formats : json (affichage), pdf, xlsx (Excel).
class ReportController extends Controller
{
    public const TYPES = [
        'emprunts' => 'Emprunts',
        'retours' => 'Retours',
        'retards' => 'Emprunts en retard',
        'inventaire' => 'Inventaire des exemplaires',
        'adherents' => 'Adhérents',
        'reservations' => 'Réservations',
        'penalites' => 'Pénalités',
        'paiements' => 'Paiements',
        'livres_populaires' => 'Livres les plus empruntés',
        'categories_actives' => 'Catégories les plus actives',
    ];

    public const PDF_MAX_ROWS = 500;

    // Rapports financiers : administrateur uniquement
    private const FINANCIAL = ['penalites', 'paiements'];

    public function show(Request $request, string $type)
    {
        abort_unless(isset(self::TYPES[$type]), 404);
        if (in_array($type, self::FINANCIAL, true)) {
            Gate::authorize('view-financial-reports');
        }
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'format' => ['nullable', 'in:json,pdf,xlsx'],
        ]);
        $from = $request->input('from');
        $to = $request->input('to');
        [$columns, $rows] = $this->build($type, $from, $to);
        $title = self::TYPES[$type];
        $period = ($from || $to)
            ? 'Période : '.($from ? date('d/m/Y', strtotime($from)) : 'début').' → '.($to ? date('d/m/Y', strtotime($to)) : "aujourd'hui")
            : 'Toutes périodes';

        $format = $request->input('format', 'json');
        // DomPDF consomme beaucoup de mémoire sur les grands tableaux : au-delà, on propose l'export Excel.
        if ($format === 'pdf' && count($rows) > self::PDF_MAX_ROWS) {
            return response()->json([
                'message' => 'Le rapport contient '.count($rows).' lignes : le PDF est limité à '.self::PDF_MAX_ROWS.' lignes. Réduisez la période ou utilisez l\'export Excel.',
            ], 422);
        }
        if ($format !== 'json') {
            ActivityLog::record('rapport.export', "Export {$format} du rapport « {$title} »", null, ['from' => $from, 'to' => $to]);
        }
        $filename = 'rapport-'.$type.'-'.now()->format('Y-m-d');

        return match ($format) {
            'pdf' => Pdf::loadView('reports.pdf', [
                'title' => $title, 'period' => $period, 'columns' => $columns, 'rows' => $rows,
                'library' => Settings::get('library_name'), 'generatedAt' => now()->format('d/m/Y H:i'),
            ])->setPaper('a4', count($columns) > 6 ? 'landscape' : 'portrait')->download($filename.'.pdf'),
            'xlsx' => $this->xlsx($title, $period, $columns, $rows, $filename.'.xlsx'),
            default => response()->json(['title' => $title, 'period' => $period, 'columns' => $columns, 'rows' => $rows]),
        };
    }

    private function build(string $type, ?string $from, ?string $to): array
    {
        $between = function ($query, string $column) use ($from, $to) {
            return $query->when($from, fn ($q) => $q->whereDate($column, '>=', $from))
                ->when($to, fn ($q) => $q->whereDate($column, '<=', $to));
        };
        $d = fn ($date) => $date ? $date->format('d/m/Y') : '—';
        $money = fn ($v) => number_format((float) $v, 2, ',', ' ');
        $loanWith = ['member:id,first_name,last_name,membership_number', 'copy:id,book_id,inventory_number', 'copy.book:id,title'];
        $statusLabels = ['en_cours' => 'En cours', 'en_retard' => 'En retard', 'retourne' => 'Retourné', 'perdu' => 'Perdu'];

        switch ($type) {
            case 'emprunts':
            case 'retours':
            case 'retards':
                $query = Loan::with($loanWith);
                if ($type === 'emprunts') {
                    $between($query, 'borrowed_at')->orderBy('borrowed_at');
                } elseif ($type === 'retours') {
                    $between($query->whereNotNull('returned_at'), 'returned_at')->orderBy('returned_at');
                } else {
                    $between($query->where('status', 'en_retard'), 'due_at')->orderBy('due_at');
                }
                $columns = ['n' => 'N°', 'member' => 'Adhérent', 'book' => 'Livre', 'copy' => 'Exemplaire', 'borrowed' => 'Emprunté le',
                    'due' => 'Retour prévu', 'returned' => 'Rendu le', 'late' => 'Jours de retard', 'status' => 'Statut'];
                $rows = $query->get()->map(fn (Loan $l) => [
                    'n' => $l->id, 'member' => $l->member->full_name.' ('.$l->member->membership_number.')',
                    'book' => $l->copy->book->title, 'copy' => $l->copy->inventory_number,
                    'borrowed' => $d($l->borrowed_at), 'due' => $d($l->due_at), 'returned' => $d($l->returned_at),
                    'late' => $l->days_late, 'status' => $statusLabels[$l->status],
                ]);
                break;

            case 'inventaire':
                $columns = ['inventory' => 'Inventaire', 'barcode' => 'Code-barres', 'book' => 'Livre', 'isbn' => 'ISBN',
                    'condition' => 'État', 'location' => 'Emplacement', 'acquired' => 'Acquis le', 'status' => 'Statut'];
                $rows = $between(BookCopy::with('book:id,title,isbn'), 'acquired_at')->orderBy('inventory_number')->get()->map(fn (BookCopy $c) => [
                    'inventory' => $c->inventory_number, 'barcode' => $c->barcode, 'book' => $c->book->title, 'isbn' => $c->book->isbn,
                    'condition' => ucfirst($c->condition), 'location' => $c->location ?? '—', 'acquired' => $d($c->acquired_at), 'status' => ucfirst($c->status),
                ]);
                break;

            case 'adherents':
                $columns = ['number' => 'N° adhérent', 'name' => 'Nom', 'email' => 'E-mail', 'phone' => 'Téléphone',
                    'registered' => 'Inscrit le', 'expires' => 'Expire le', 'status' => 'Statut', 'loans' => 'Emprunts'];
                $rows = $between(Member::with('user:id,email')->withCount('loans'), 'registered_at')->orderBy('last_name')->get()->map(fn (Member $m) => [
                    'number' => $m->membership_number, 'name' => $m->full_name, 'email' => $m->user->email, 'phone' => $m->phone ?? '—',
                    'registered' => $d($m->registered_at), 'expires' => $d($m->expires_at),
                    'status' => $m->status === 'suspendu' ? 'Suspendu' : ($m->is_valid ? 'Actif' : 'Expiré'), 'loans' => $m->loans_count,
                ]);
                break;

            case 'reservations':
                $columns = ['n' => 'N°', 'member' => 'Adhérent', 'book' => 'Livre', 'reserved' => 'Réservé le', 'deadline' => 'À retirer avant', 'status' => 'Statut'];
                $rows = $between(Reservation::with('member:id,first_name,last_name', 'book:id,title'), 'reserved_at')->orderBy('reserved_at')->get()->map(fn (Reservation $r) => [
                    'n' => $r->id, 'member' => $r->member->full_name, 'book' => $r->book->title, 'reserved' => $r->reserved_at->format('d/m/Y'),
                    'deadline' => $d($r->pickup_deadline), 'status' => str_replace('_', ' ', ucfirst($r->status)),
                ]);
                break;

            case 'penalites':
                $columns = ['n' => 'N°', 'date' => 'Date', 'member' => 'Adhérent', 'type' => 'Type', 'days' => 'Jours', 'amount' => 'Montant (MAD)',
                    'paid' => 'Payé (MAD)', 'remaining' => 'Reste (MAD)', 'status' => 'Statut'];
                $rows = $between(Penalty::with('member:id,first_name,last_name'), 'created_at')->orderBy('created_at')->get()->map(fn (Penalty $p) => [
                    'n' => $p->id, 'date' => $p->created_at->format('d/m/Y'), 'member' => $p->member->full_name, 'type' => ucfirst($p->type),
                    'days' => $p->days_late, 'amount' => $money($p->amount), 'paid' => $money($p->paid_amount), 'remaining' => $money($p->remaining_amount),
                    'status' => ['impayee' => 'Impayée', 'partielle' => 'Partielle', 'payee' => 'Payée', 'annulee' => 'Annulée'][$p->status],
                ]);
                break;

            case 'paiements':
                $columns = ['ref' => 'Référence', 'date' => 'Date', 'member' => 'Adhérent', 'amount' => 'Montant (MAD)', 'method' => 'Mode', 'by' => 'Encaissé par'];
                $rows = $between(Payment::with('penalty.member:id,first_name,last_name', 'receiver:id,name'), 'paid_at')->orderBy('paid_at')->get()->map(fn (Payment $p) => [
                    'ref' => $p->reference, 'date' => $p->paid_at->format('d/m/Y H:i'), 'member' => $p->penalty->member->full_name,
                    'amount' => $money($p->amount), 'method' => ['especes' => 'Espèces', 'carte' => 'Carte', 'virement' => 'Virement'][$p->method],
                    'by' => $p->receiver?->name ?? '—',
                ]);
                break;

            case 'livres_populaires':
                $columns = ['rank' => 'Rang', 'title' => 'Livre', 'isbn' => 'ISBN', 'total' => "Nombre d'emprunts"];
                $rows = DashboardController::topBooks(50, $from, $to)->values()->map(fn ($b, $i) => [
                    'rank' => $i + 1, 'title' => $b->title, 'isbn' => $b->isbn, 'total' => $b->total,
                ]);
                break;

            default: // categories_actives
                $columns = ['rank' => 'Rang', 'name' => 'Catégorie', 'total' => "Nombre d'emprunts"];
                $rows = DashboardController::topCategories(50, $from, $to)->values()->map(fn ($c, $i) => [
                    'rank' => $i + 1, 'name' => $c->name, 'total' => $c->total,
                ]);
        }

        return [$columns, $rows->values()->all()];
    }

    private function xlsx(string $title, string $period, array $columns, array $rows, string $filename)
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle(mb_substr($title, 0, 31));
        $sheet->setCellValue('A1', $title);
        $sheet->setCellValue('A2', $period);
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);
        $sheet->fromArray(array_values($columns), null, 'A4');
        $sheet->getStyle('A4:'.$sheet->getHighestColumn().'4')->getFont()->setBold(true);
        $data = array_map(fn ($row) => array_map(fn ($k) => $row[$k], array_keys($columns)), $rows);
        if ($data) {
            $sheet->fromArray($data, null, 'A5');
        }
        foreach (range(1, count($columns)) as $i) {
            $sheet->getColumnDimensionByColumn($i)->setAutoSize(true);
        }

        return response()->streamDownload(function () use ($spreadsheet) {
            (new Xlsx($spreadsheet))->save('php://output');
        }, $filename, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }
}
