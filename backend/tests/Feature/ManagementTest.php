<?php

namespace Tests\Feature;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use App\Models\Loan;
use App\Models\Member;
use App\Support\Settings;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

// Catalogue, adhérents, paramètres, tableaux de bord et rapports.
class ManagementTest extends TestCase
{
    public function test_admin_creates_a_book_with_cover_and_duplicate_isbn_is_rejected(): void
    {
        Storage::fake('public');
        $admin = $this->admin();
        $payload = [
            'title' => 'Le Petit Prince', 'isbn' => '978-2-07-061275-8', 'category_id' => Category::factory()->create()->id,
            'author_ids' => [Author::factory()->create()->id], 'language' => 'Français',
            'cover' => UploadedFile::fake()->image('couverture.jpg', 400, 600),
        ];
        $this->as($admin)->post('/api/admin/books', $payload, ['Accept' => 'application/json'])->assertCreated();
        $book = Book::firstOrFail();
        $this->assertSame('9782070612758', $book->isbn, "L'ISBN est normalisé");
        Storage::disk('public')->assertExists($book->cover_path);

        $payload['cover'] = null;
        $this->as($admin)->postJson('/api/admin/books', $payload)->assertStatus(422)
            ->assertJsonPath('errors.isbn.0', 'Un livre avec cet ISBN existe déjà dans le catalogue.');
    }

    public function test_cover_upload_rejects_non_images(): void
    {
        $this->as($this->admin())->post('/api/admin/books', [
            'title' => 'X', 'isbn' => '9780132350884', 'category_id' => Category::factory()->create()->id,
            'author_ids' => [Author::factory()->create()->id], 'language' => 'Français',
            'cover' => UploadedFile::fake()->create('script.php', 10, 'application/x-php'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('cover');
    }

    public function test_librarian_can_read_books_but_not_modify_them(): void
    {
        $lib = $this->librarian();
        $book = Book::factory()->create();
        $this->as($lib)->getJson("/api/staff/books/{$book->id}")->assertOk();
        $this->as($lib)->postJson("/api/admin/books/{$book->id}/toggle-archive")->assertForbidden();
    }

    public function test_archived_books_are_hidden_from_public_catalog(): void
    {
        $visible = Book::factory()->create(['title' => 'Livre visible']);
        $archived = Book::factory()->create(['title' => 'Livre archivé', 'is_archived' => true]);
        $this->getJson('/api/catalog?per_page=50')->assertOk()->assertJsonFragment(['title' => 'Livre visible'])->assertJsonMissing(['title' => 'Livre archivé']);
        $this->getJson("/api/catalog/{$archived->id}")->assertNotFound();
        $this->getJson("/api/catalog/{$visible->id}")->assertOk();
    }

    public function test_copies_get_unique_codes_and_lookup_works(): void
    {
        $book = Book::factory()->create();
        $this->as($this->admin())->postJson("/api/admin/books/{$book->id}/copies", ['quantity' => 3, 'condition' => 'neuf'])->assertCreated();
        $codes = $book->copies()->pluck('barcode');
        $this->assertCount(3, $codes->unique());
        $this->as($this->librarian())->getJson('/api/staff/copies/lookup?code='.$codes->first())->assertOk()->assertJsonPath('copy.book_id', $book->id);
        $this->as($this->librarian())->getJson('/api/staff/copies/lookup?code=INCONNU')->assertNotFound();
    }

    public function test_csv_import_creates_books_and_skips_duplicates(): void
    {
        Book::factory()->create(['isbn' => '9782070360024']);
        $csv = "isbn;titre;auteurs;categorie;editeur\n9782070360024;L'Étranger;Albert Camus;Romans;Gallimard\n9782253096344;Les Misérables;Victor Hugo;Romans;Le Livre de Poche\n";
        $file = UploadedFile::fake()->createWithContent('livres.csv', $csv);
        $this->as($this->admin())->post('/api/admin/books/import', ['file' => $file], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('created', 1);
        $this->assertTrue(Book::where('title', 'Les Misérables')->exists());
    }

    public function test_staff_registers_member_who_receives_reset_link(): void
    {
        Notification::fake();
        $this->as($this->librarian())->postJson('/api/staff/members', [
            'payment_received' => true,
            'first_name' => 'Omar', 'last_name' => 'Idrissi', 'email' => 'omar@exemple.ma', 'phone' => '0612345678',
        ])->assertCreated();
        $member = Member::firstOrFail();
        Notification::assertSentTo($member->user, ResetPassword::class);
        $this->assertSame(today()->addMonths(12)->toDateString(), $member->expires_at->toDateString());
    }

    public function test_renewal_extends_from_current_end_date(): void
    {
        $member = $this->member(['expires_at' => today()->addDays(10)]);
        $this->as($this->librarian())->postJson("/api/staff/members/{$member->id}/renew")->assertOk();
        $this->assertSame(today()->addDays(10)->addMonths(12)->toDateString(), $member->fresh()->expires_at->toDateString());
        $this->assertSame(1, $member->subscriptions()->where('type', 'renouvellement')->count());

        $expired = $this->member(['expires_at' => today()->subMonths(3)]);
        $this->as($this->librarian())->postJson("/api/staff/members/{$expired->id}/renew")->assertOk();
        $this->assertSame(today()->addMonths(12)->toDateString(), $expired->fresh()->expires_at->toDateString());
    }

    public function test_settings_change_application_behaviour(): void
    {
        $admin = $this->admin();
        $settings = Settings::all();
        unset($settings['logo_path'], $settings['logo_url']);
        $this->as($admin)->putJson('/api/admin/settings', ['loan_duration_days' => 21, 'library_name' => 'Médiathèque Test'] + $settings)->assertOk();
        $this->getJson('/api/settings/public')->assertJsonPath('library_name', 'Médiathèque Test');

        $this->as($this->librarian())->postJson('/api/staff/loans', ['member_id' => $this->member()->id, 'book_copy_id' => $this->copy()->id])->assertCreated();
        $this->assertSame(today()->addDays(21)->toDateString(), Loan::first()->due_at->toDateString());
    }

    public function test_admin_dashboard_statistics_come_from_the_database(): void
    {
        $this->copy();
        $borrowed = $this->copy(['status' => 'emprunte']);
        Loan::create(['member_id' => $this->member()->id, 'book_copy_id' => $borrowed->id, 'borrowed_at' => today()->subDays(20),
            'due_at' => today()->subDays(6), 'status' => 'en_retard', 'daily_penalty_rate' => 5]);

        $res = $this->as($this->admin())->getJson('/api/admin/dashboard')->assertOk();
        $res->assertJsonPath('stats.copies', 2)->assertJsonPath('stats.available_copies', 1)
            ->assertJsonPath('stats.borrowed_copies', 1)->assertJsonPath('stats.overdue_loans', 1)->assertJsonPath('stats.members', 1);
        $this->assertCount(12, $res->json('charts.activity_by_month'));
        $this->assertSame(1, collect($res->json('charts.activity_by_month'))->sum('loans'));
    }

    public function test_reports_export_pdf_and_excel(): void
    {
        Loan::create(['member_id' => $this->member()->id, 'book_copy_id' => $this->copy(['status' => 'emprunte'])->id, 'borrowed_at' => today(),
            'due_at' => today()->addDays(14), 'status' => 'en_cours', 'daily_penalty_rate' => 5]);
        $admin = $this->admin();
        $this->as($admin)->getJson('/api/staff/reports/emprunts')->assertOk()->assertJsonCount(1, 'rows');
        $this->as($admin)->get('/api/staff/reports/emprunts?format=pdf')->assertOk()->assertHeader('content-type', 'application/pdf');
        $xlsx = $this->as($admin)->get('/api/staff/reports/inventaire?format=xlsx')->assertOk();
        $this->assertStringContainsString('spreadsheetml', $xlsx->headers->get('content-type'));
        $this->as($admin)->getJson('/api/staff/reports/emprunts?from=2026-12-01&to=2026-01-01')->assertStatus(422);
    }

    public function test_members_only_see_public_fields_of_the_catalog(): void
    {
        $other = $this->member();
        $book = Book::factory()->create();
        $response = $this->as($this->member()->user)->getJson("/api/catalog/{$book->id}")->assertOk();
        $this->assertStringNotContainsString($other->user->email, $response->getContent());
    }
}
