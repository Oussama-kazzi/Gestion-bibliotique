<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Book;
use App\Models\BookCopy;
use App\Models\Loan;
use App\Models\Member;
use App\Models\Payment;
use App\Models\Penalty;
use App\Models\Reservation;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

// Tableaux de bord : toutes les valeurs viennent de requêtes sur la base de données.
class DashboardController extends Controller
{
    public function admin(): JsonResponse
    {
        $from = now()->startOfMonth()->subMonths(11);

        return response()->json([
            'stats' => [
                'books' => Book::where('is_archived', false)->count(),
                'copies' => BookCopy::whereNotIn('status', ['archive', 'perdu'])->count(),
                'available_copies' => BookCopy::where('status', 'disponible')->count(),
                'borrowed_copies' => BookCopy::where('status', 'emprunte')->count(),
                'members' => Member::count(),
                'active_members' => Member::where('status', 'actif')->whereDate('expires_at', '>=', today())->count(),
                'active_loans' => Loan::whereIn('status', Loan::OPEN_STATUSES)->count(),
                'overdue_loans' => Loan::where('status', 'en_retard')->count(),
                'pending_reservations' => Reservation::whereIn('status', ['en_attente', 'confirmee'])->count(),
                'unpaid_penalties' => (float) Penalty::whereIn('status', ['impayee', 'partielle'])->selectRaw('COALESCE(SUM(amount - paid_amount),0) t')->value('t'),
                'collected_penalties' => (float) Payment::sum('amount'),
            ],
            'charts' => [
                'activity_by_month' => $this->monthlyActivity($from),
                'top_books' => $this->topBooks(8),
                'top_categories' => $this->topCategories(8),
                'availability' => BookCopy::select('status', DB::raw('COUNT(*) as total'))->groupBy('status')->pluck('total', 'status'),
            ],
            'recent_activity' => ActivityLog::with('user:id,name')->latest('created_at')->latest('id')->limit(8)
                ->get(['id', 'user_id', 'action', 'description', 'created_at']),
        ]);
    }

    public function librarian(): JsonResponse
    {
        $with = ['member:id,first_name,last_name,membership_number', 'copy:id,book_id,inventory_number', 'copy.book:id,title'];

        return response()->json([
            'stats' => [
                'loans_today' => Loan::whereDate('borrowed_at', today())->count(),
                'returns_today' => Loan::whereDate('returned_at', today())->count(),
                'due_today' => Loan::whereIn('status', Loan::OPEN_STATUSES)->whereDate('due_at', today())->count(),
                'overdue' => Loan::where('status', 'en_retard')->count(),
                'pending_reservations' => Reservation::where('status', 'en_attente')->count(),
                'ready_reservations' => Reservation::where('status', 'disponible')->count(),
            ],
            'today_loans' => Loan::with($with)->whereDate('borrowed_at', today())->latest('id')->limit(10)->get(),
            'today_returns' => Loan::with($with)->whereDate('returned_at', today())->latest('updated_at')->limit(10)->get(),
            'expected_returns' => Loan::with($with)->where('status', 'en_cours')->whereBetween('due_at', [today(), today()->addDays(3)])->orderBy('due_at')->limit(10)->get(),
            'overdue_loans' => Loan::with($with)->where('status', 'en_retard')->orderBy('due_at')->limit(10)->get(),
            'pending_reservations' => Reservation::with('member:id,first_name,last_name,membership_number', 'book:id,title')
                ->whereIn('status', ['en_attente', 'disponible'])->orderBy('reserved_at')->limit(10)->get(),
            'recent_members' => Member::latest()->limit(6)->get(),
        ]);
    }

    // 12 derniers mois : emprunts, retours et nouveaux adhérents par mois
    private function monthlyActivity(Carbon $from): array
    {
        $count = fn ($model, string $column) => $model::where($column, '>=', $from)
            ->selectRaw("DATE_FORMAT({$column}, '%Y-%m') as month, COUNT(*) as total")->groupBy('month')->pluck('total', 'month');
        $loans = $count(Loan::class, 'borrowed_at');
        $returns = $count(Loan::class, 'returned_at');
        $members = $count(Member::class, 'registered_at');

        $months = [];
        for ($d = $from->copy(); $d <= now(); $d->addMonth()) {
            $key = $d->format('Y-m');
            $months[] = [
                'month' => $key,
                'label' => ucfirst($d->locale('fr')->translatedFormat('M Y')),
                'loans' => (int) ($loans[$key] ?? 0),
                'returns' => (int) ($returns[$key] ?? 0),
                'members' => (int) ($members[$key] ?? 0),
            ];
        }

        return $months;
    }

    public static function topBooks(int $limit, ?string $from = null, ?string $to = null)
    {
        return DB::table('loans')->join('book_copies', 'book_copies.id', '=', 'loans.book_copy_id')
            ->join('books', 'books.id', '=', 'book_copies.book_id')
            ->when($from, fn ($q) => $q->whereDate('loans.borrowed_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('loans.borrowed_at', '<=', $to))
            ->select('books.id', 'books.title', 'books.isbn', DB::raw('COUNT(loans.id) as total'))
            ->groupBy('books.id', 'books.title', 'books.isbn')->orderByDesc('total')->limit($limit)->get();
    }

    public static function topCategories(int $limit, ?string $from = null, ?string $to = null)
    {
        return DB::table('loans')->join('book_copies', 'book_copies.id', '=', 'loans.book_copy_id')
            ->join('books', 'books.id', '=', 'book_copies.book_id')
            ->join('categories', 'categories.id', '=', 'books.category_id')
            ->when($from, fn ($q) => $q->whereDate('loans.borrowed_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('loans.borrowed_at', '<=', $to))
            ->select('categories.id', 'categories.name', DB::raw('COUNT(loans.id) as total'))
            ->groupBy('categories.id', 'categories.name')->orderByDesc('total')->limit($limit)->get();
    }
}
