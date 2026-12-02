<?php

namespace App\Support;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use League\Flysystem\Config;
use League\Flysystem\FileAttributes;
use League\Flysystem\FilesystemAdapter;
use League\Flysystem\UnableToCheckExistence;
use League\Flysystem\UnableToDeleteFile;
use League\Flysystem\UnableToReadFile;
use League\Flysystem\UnableToRetrieveMetadata;
use League\Flysystem\UnableToWriteFile;
use Throwable;

/**
 * Disque Laravel « vercel-blob » : stockage persistant des images (couvertures, photos, logo) sur Vercel Blob.
 *
 * Sur Vercel, le disque du serveur est en lecture seule et effacé à chaque déploiement : les fichiers envoyés
 * doivent donc vivre ailleurs. Cet adaptateur parle directement à l'API HTTP de Vercel Blob (il n'existe pas de
 * SDK PHP officiel) et implémente l'interface Flysystem : le code existant (store(), delete(), url()) ne change pas.
 *
 * Le chemin enregistré en base (ex. « covers/aB3x….jpg ») devient le nom du fichier dans Blob : l'URL publique
 * est toujours https://<store>.public.blob.vercel-storage.com/<chemin>. Le jeton reste côté serveur.
 */
class VercelBlobAdapter implements FilesystemAdapter
{
    private const API = 'https://vercel.com/api/blob';

    private const API_VERSION = '13';

    private string $storeId;

    public function __construct(private string $token, private int $cacheMaxAge = 31536000)
    {
        // Jeton « vercel_blob_rw_<storeId>_<secret> » : l'identifiant du store donne l'adresse publique des fichiers
        $this->storeId = explode('_', $token)[3] ?? '';
        if ($this->storeId === '') {
            throw new \InvalidArgumentException('BLOB_READ_WRITE_TOKEN invalide.');
        }
    }

    public function getUrl(string $path): string
    {
        return 'https://'.strtolower($this->storeId).'.public.blob.vercel-storage.com/'.ltrim($path, '/');
    }

    private function api(): PendingRequest
    {
        return Http::withToken($this->token)
            ->withHeaders(['x-api-version' => self::API_VERSION, 'x-vercel-blob-store-id' => $this->storeId])
            ->acceptJson()
            ->timeout(30)
            ->retry(2, 300, throw: false);
    }

    public function write(string $path, string $contents, Config $config): void
    {
        // Type MIME déduit du contenu réel (et non du nom de fichier envoyé par le navigateur)
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($contents) ?: 'application/octet-stream';
        try {
            $response = $this->api()
                ->withHeaders([
                    'x-vercel-blob-access' => 'public',
                    'x-content-type' => $mime,
                    'x-add-random-suffix' => '0', // le nom est déjà aléatoire (store() de Laravel)
                    'x-allow-overwrite' => '1',
                    'x-cache-control-max-age' => (string) $this->cacheMaxAge, // noms uniques : cache long sans risque
                ])
                ->withBody($contents, $mime)
                ->put(self::API.'/?'.http_build_query(['pathname' => ltrim($path, '/')]));
        } catch (Throwable $e) {
            throw UnableToWriteFile::atLocation($path, $e->getMessage(), $e);
        }
        if (! $response->successful()) {
            throw UnableToWriteFile::atLocation($path, $this->error($response));
        }
    }

    public function writeStream(string $path, $contents, Config $config): void
    {
        $this->write($path, (string) stream_get_contents($contents), $config);
    }

    public function read(string $path): string
    {
        $response = Http::timeout(30)->get($this->getUrl($path));
        if (! $response->successful()) {
            throw UnableToReadFile::fromLocation($path, $this->error($response));
        }

        return $response->body();
    }

    public function readStream(string $path)
    {
        $stream = fopen('php://temp', 'w+b');
        fwrite($stream, $this->read($path));
        rewind($stream);

        return $stream;
    }

    public function delete(string $path): void
    {
        try {
            $response = $this->api()->post(self::API.'/delete', ['urls' => [$this->getUrl($path)]]);
        } catch (Throwable $e) {
            throw UnableToDeleteFile::atLocation($path, $e->getMessage(), $e);
        }
        // Un fichier déjà absent n'est pas une erreur (même comportement que le disque local)
        if (! $response->successful() && $response->status() !== 404) {
            throw UnableToDeleteFile::atLocation($path, $this->error($response));
        }
    }

    public function fileExists(string $path): bool
    {
        return $this->head($path) !== null;
    }

    public function directoryExists(string $path): bool
    {
        return iterator_count($this->blobs(rtrim($path, '/').'/', 1)) > 0;
    }

    public function deleteDirectory(string $path): void
    {
        $urls = [];
        foreach ($this->blobs(rtrim($path, '/').'/') as $blob) {
            $urls[] = $blob['url'];
        }
        foreach (array_chunk($urls, 100) as $chunk) {
            $this->api()->post(self::API.'/delete', ['urls' => $chunk])->throw();
        }
    }

    public function createDirectory(string $path, Config $config): void
    {
        // Pas de dossiers dans Blob : ils existent dès qu'un fichier y est déposé.
    }

    public function setVisibility(string $path, string $visibility): void
    {
        // Store public : tous les fichiers sont publics (ce sont des images affichées sur le site).
    }

    public function visibility(string $path): FileAttributes
    {
        return new FileAttributes($path, null, 'public');
    }

    public function mimeType(string $path): FileAttributes
    {
        return new FileAttributes($path, null, null, null, $this->metadata($path)['contentType'] ?? null);
    }

    public function lastModified(string $path): FileAttributes
    {
        $uploaded = $this->metadata($path)['uploadedAt'] ?? null;

        return new FileAttributes($path, null, null, $uploaded ? strtotime($uploaded) : null);
    }

    public function fileSize(string $path): FileAttributes
    {
        return new FileAttributes($path, $this->metadata($path)['size'] ?? null);
    }

    public function listContents(string $path, bool $deep): iterable
    {
        $prefix = $path === '' ? '' : rtrim($path, '/').'/';
        foreach ($this->blobs($prefix) as $blob) {
            if (! $deep && str_contains(substr($blob['pathname'], strlen($prefix)), '/')) {
                continue;
            }
            yield new FileAttributes($blob['pathname'], $blob['size'] ?? null, 'public', isset($blob['uploadedAt']) ? strtotime($blob['uploadedAt']) : null);
        }
    }

    public function move(string $source, string $destination, Config $config): void
    {
        $this->copy($source, $destination, $config);
        $this->delete($source);
    }

    public function copy(string $source, string $destination, Config $config): void
    {
        $this->write($destination, $this->read($source), $config);
    }

    /** Métadonnées d'un fichier, ou null s'il n'existe pas. */
    private function head(string $path): ?array
    {
        try {
            $response = $this->api()->get(self::API, ['url' => $this->getUrl($path)]);
        } catch (Throwable $e) {
            throw UnableToCheckExistence::forLocation($path, $e);
        }
        if ($response->status() === 404) {
            return null;
        }
        if (! $response->successful()) {
            throw UnableToCheckExistence::forLocation($path);
        }

        return $response->json();
    }

    private function metadata(string $path): array
    {
        return $this->head($path) ?? throw UnableToRetrieveMetadata::create($path, 'metadata', 'Fichier introuvable.');
    }

    /** Parcourt les fichiers d'un préfixe, page par page. */
    private function blobs(string $prefix, ?int $limit = null): \Generator
    {
        $cursor = null;
        do {
            $query = array_filter(['prefix' => $prefix, 'limit' => $limit ?? 1000, 'cursor' => $cursor]);
            $page = $this->api()->get(self::API, $query)->throw()->json();
            foreach ($page['blobs'] ?? [] as $blob) {
                yield $blob;
            }
            $cursor = ($page['hasMore'] ?? false) && $limit === null ? ($page['cursor'] ?? null) : null;
        } while ($cursor);
    }

    private function error(Response $response): string
    {
        return 'Vercel Blob '.$response->status().' : '.($response->json('error.message') ?? substr($response->body(), 0, 200));
    }
}
