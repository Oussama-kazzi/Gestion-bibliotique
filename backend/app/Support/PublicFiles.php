<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Throwable;

// Images publiques (couvertures, photos, logo) : adresse, remplacement et suppression sans fichier orphelin.
class PublicFiles
{
    // Adresse publique à partir du chemin stocké en base.
    // - Production (disque « vercel-blob ») : URL permanente de Vercel Blob, servie par son CDN.
    // - Local : /storage/... servi par Laravel (comportement d'origine, inchangé).
    public static function url(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        return config('filesystems.disks.public.driver') === 'vercel-blob'
            ? Storage::disk('public')->url($path)
            : asset('storage/'.$path);
    }

    /**
     * Remplace une image dans le bon ordre : 1. enregistrer la nouvelle (nom aléatoire) ; 2. mettre à jour la base
     * via $save ; 3. seulement ensuite supprimer l'ancienne. Si l'envoi échoue, rien n'est modifié ; si la base
     * échoue, la nouvelle image est supprimée (pas de fichier orphelin).
     */
    public static function replace(UploadedFile $file, string $directory, ?string $oldPath, callable $save): string
    {
        $newPath = $file->store($directory, 'public');
        if ($newPath === false) {
            throw new \RuntimeException("L'image n'a pas pu être enregistrée.");
        }
        try {
            $save($newPath);
        } catch (Throwable $e) {
            self::delete($newPath);
            throw $e;
        }
        self::delete($oldPath);

        return $newPath;
    }

    // Suppression « au mieux » : une image déjà absente ou un stockage momentanément indisponible ne doit pas
    // faire échouer l'action de l'utilisateur (l'erreur est simplement journalisée).
    public static function delete(?string $path): void
    {
        if (! $path) {
            return;
        }
        try {
            Storage::disk('public')->delete($path);
        } catch (Throwable $e) {
            report($e);
        }
    }
}
