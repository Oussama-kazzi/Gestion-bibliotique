<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

// Copie les images déjà présentes dans storage/app/public (couvertures, photos, logo) vers Vercel Blob,
// sous le MÊME chemin : les chemins enregistrés en base restent valables, aucune donnée n'est modifiée.
// Relançable sans risque : les fichiers déjà présents dans Blob sont ignorés.
//   BLOB_READ_WRITE_TOKEN=... php artisan bibliotheque:images-vers-blob
class UploadImagesToBlob extends Command
{
    protected $signature = 'bibliotheque:images-vers-blob {--dry-run : Afficher ce qui serait envoyé, sans rien envoyer}';

    protected $description = 'Copie les images locales (couvertures, photos, logo) vers Vercel Blob, sous le même chemin';

    private const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

    public function handle(): int
    {
        $token = (string) env('BLOB_READ_WRITE_TOKEN');
        if ($token === '') {
            $this->error('BLOB_READ_WRITE_TOKEN manquant.');

            return self::FAILURE;
        }
        $local = Storage::build(['driver' => 'local', 'root' => storage_path('app/public')]);
        $blob = Storage::build(['driver' => 'vercel-blob', 'token' => $token, 'throw' => true]);

        $files = collect($local->allFiles())
            ->filter(fn (string $f) => in_array(strtolower(pathinfo($f, PATHINFO_EXTENSION)), self::EXTENSIONS, true))
            ->values();
        $this->info($files->count().' image(s) trouvée(s) dans storage/app/public');

        $sent = $skipped = 0;
        foreach ($files as $file) {
            if ($blob->exists($file)) {
                $skipped++;

                continue;
            }
            if (! $this->option('dry-run')) {
                $blob->put($file, $local->get($file));
            }
            $sent++;
            $this->line(($this->option('dry-run') ? '[test] ' : '').'→ '.$file);
        }
        $this->info("Envoyées : {$sent} · déjà présentes : {$skipped}");

        return self::SUCCESS;
    }
}
