<?php

namespace Tests\Feature;

use App\Models\Author;
use App\Models\Book;
use App\Support\PublicFiles;
use App\Support\Settings;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

// Images (couvertures, photos, logo) : stockage Vercel Blob en production, remplacement sans perte ni fichier orphelin.
class ImageStorageTest extends TestCase
{
    private const TOKEN = 'vercel_blob_rw_TestStore123_secret';

    private function useBlobDisk(): void
    {
        config(['filesystems.disks.public' => ['driver' => 'vercel-blob', 'token' => self::TOKEN, 'throw' => true]]);
        Storage::forgetDisk('public');
    }

    private function bookWithCover(string $path): Book
    {
        $book = Book::factory()->create(['cover_path' => $path]);
        $book->authors()->attach(Author::factory()->create());

        return $book;
    }

    private function updatePayload(Book $book, array $extra = []): array
    {
        return [
            'title' => $book->title, 'isbn' => $book->isbn, 'category_id' => $book->category_id,
            'author_ids' => $book->authors()->pluck('authors.id')->all(), 'language' => 'Français',
        ] + $extra;
    }

    public function test_blob_adapter_uploads_with_the_expected_api_contract_and_builds_public_urls(): void
    {
        Http::fake(['vercel.com/api/blob/*' => Http::response(['url' => 'x'])]);
        $this->useBlobDisk();

        Storage::disk('public')->put('covers/abc.png', UploadedFile::fake()->image('a.png', 10, 10)->getContent());

        Http::assertSent(fn (HttpRequest $r) => $r->method() === 'PUT'
            && str_contains($r->url(), 'pathname=covers%2Fabc.png')
            && $r->hasHeader('Authorization', 'Bearer '.self::TOKEN)
            && $r->hasHeader('x-vercel-blob-access', 'public')
            && $r->hasHeader('x-content-type', 'image/png') // type déduit du contenu réel
            && $r->hasHeader('x-add-random-suffix', '0')
            && $r->hasHeader('x-vercel-blob-store-id', 'TestStore123'));
        $this->assertSame('https://teststore123.public.blob.vercel-storage.com/covers/abc.png', PublicFiles::url('covers/abc.png'));
    }

    public function test_blob_adapter_delete_and_exists(): void
    {
        // Comme l'API réelle : métadonnées d'un fichier absent -> 404 ; liste d'un préfixe vide -> 200 sans fichier
        Http::fake(fn (HttpRequest $r) => match (true) {
            str_ends_with($r->url(), '/delete') => Http::response([]),
            str_contains($r->url(), 'url=') => Http::response(['error' => ['message' => 'not found']], 404),
            default => Http::response(['blobs' => [], 'hasMore' => false]),
        });
        $this->useBlobDisk();

        $this->assertFalse(Storage::disk('public')->exists('covers/absent.jpg'));
        Storage::disk('public')->delete('covers/old.jpg');
        Http::assertSent(fn (HttpRequest $r) => $r->url() === 'https://vercel.com/api/blob/delete'
            && $r['urls'] === ['https://teststore123.public.blob.vercel-storage.com/covers/old.jpg']);
    }

    public function test_replacing_a_cover_keeps_the_new_one_and_deletes_the_old_one(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('covers/ancienne.jpg', 'x');
        $book = $this->bookWithCover('covers/ancienne.jpg');

        $this->as($this->admin())->post("/api/admin/books/{$book->id}", $this->updatePayload($book, [
            'cover' => UploadedFile::fake()->image('nouvelle.jpg', 300, 450),
        ]), ['Accept' => 'application/json'])->assertOk();

        $book->refresh();
        $this->assertNotSame('covers/ancienne.jpg', $book->cover_path);
        Storage::disk('public')->assertExists($book->cover_path);
        Storage::disk('public')->assertMissing('covers/ancienne.jpg');
    }

    public function test_removing_a_cover_and_deleting_a_book_leave_no_orphan_file(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('covers/a.jpg', 'x');
        Storage::disk('public')->put('covers/b.jpg', 'x');
        $admin = $this->admin();

        $book = $this->bookWithCover('covers/a.jpg');
        $this->as($admin)->post("/api/admin/books/{$book->id}", $this->updatePayload($book, ['remove_cover' => '1']), ['Accept' => 'application/json'])->assertOk();
        $this->assertNull($book->refresh()->cover_path);
        Storage::disk('public')->assertMissing('covers/a.jpg');

        $other = $this->bookWithCover('covers/b.jpg');
        $this->as($admin)->deleteJson("/api/admin/books/{$other->id}")->assertOk();
        Storage::disk('public')->assertMissing('covers/b.jpg');
    }

    public function test_member_photo_and_logo_are_replaced_without_orphans(): void
    {
        Storage::fake('public');
        $member = $this->member(['photo_path' => 'photos/ancienne.jpg']);
        Storage::disk('public')->put('photos/ancienne.jpg', 'x');
        $this->as($member->user)->post('/api/profile/photo', ['photo' => UploadedFile::fake()->image('moi.jpg', 200, 200)], ['Accept' => 'application/json'])->assertOk();
        Storage::disk('public')->assertExists($member->refresh()->photo_path);
        Storage::disk('public')->assertMissing('photos/ancienne.jpg');

        $admin = $this->admin();
        $this->as($admin)->post('/api/admin/settings/logo', ['logo' => UploadedFile::fake()->image('logo1.png', 100, 100)], ['Accept' => 'application/json'])->assertOk();
        $first = Settings::get('logo_path');
        $this->as($admin)->post('/api/admin/settings/logo', ['logo' => UploadedFile::fake()->image('logo2.png', 100, 100)], ['Accept' => 'application/json'])->assertOk();
        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists(Settings::get('logo_path'));
    }

    public function test_upload_failure_returns_a_clear_error_and_keeps_the_existing_cover(): void
    {
        Http::fake(['vercel.com/api/blob/*' => Http::response(['error' => ['message' => 'indisponible']], 500)]);
        $this->useBlobDisk();
        $book = $this->bookWithCover('covers/actuelle.jpg');

        $this->as($this->admin())->post("/api/admin/books/{$book->id}", $this->updatePayload($book, [
            'cover' => UploadedFile::fake()->image('nouvelle.jpg', 300, 450),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(503)
            ->assertJsonPath('message', "L'image n'a pas pu être enregistrée. Réessayez dans quelques instants.");

        $this->assertSame('covers/actuelle.jpg', $book->refresh()->cover_path, 'La couverture actuelle est conservée');
        Http::assertNotSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/delete')); // rien n'a été supprimé
    }

    public function test_only_admins_can_upload_covers_and_logos(): void
    {
        Storage::fake('public');
        $book = $this->bookWithCover('covers/x.jpg');
        $librarian = $this->librarian();
        $this->as($librarian)->post("/api/admin/books/{$book->id}", $this->updatePayload($book, [
            'cover' => UploadedFile::fake()->image('c.jpg', 100, 150),
        ]), ['Accept' => 'application/json'])->assertForbidden();
        $this->as($librarian)->post('/api/admin/settings/logo', ['logo' => UploadedFile::fake()->image('l.png')], ['Accept' => 'application/json'])->assertForbidden();
        $this->app['auth']->forgetGuards(); // visiteur non connecté
        $this->post('/api/profile/photo', ['photo' => UploadedFile::fake()->image('p.jpg')], ['Accept' => 'application/json'])->assertUnauthorized();
    }
}
