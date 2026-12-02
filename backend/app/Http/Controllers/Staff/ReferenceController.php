<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Author;
use App\Models\Category;
use App\Models\Publisher;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Listes de référence : auteurs, catégories, éditeurs (même logique pour les trois).
// L'URL indique le type : /api/admin/references/authors, /categories, /publishers
class ReferenceController extends Controller
{
    private const TYPES = [
        'authors' => ['model' => Author::class, 'label' => 'Auteur', 'extra' => ['biography' => ['nullable', 'string', 'max:3000']]],
        'categories' => ['model' => Category::class, 'label' => 'Catégorie', 'extra' => ['description' => ['nullable', 'string', 'max:255']]],
        'publishers' => ['model' => Publisher::class, 'label' => 'Éditeur', 'extra' => ['country' => ['nullable', 'string', 'max:80']]],
    ];

    private function config(string $type): array
    {
        abort_unless(isset(self::TYPES[$type]), 404);

        return self::TYPES[$type];
    }

    public function index(Request $request, string $type): JsonResponse
    {
        $model = $this->config($type)['model'];
        $query = $model::query()->withCount('books')->orderBy('name');
        if ($q = $request->input('q')) {
            $query->where('name', 'like', "%{$q}%");
        }

        return response()->json($query->paginate($request->integer('per_page', 20))->withQueryString());
    }

    public function store(Request $request, string $type): JsonResponse
    {
        $config = $this->config($type);
        $item = $config['model']::create($this->validated($request, $type));
        ActivityLog::record('reference.creation', "{$config['label']} ajouté(e) : {$item->name}", $item);

        return response()->json(['message' => "{$config['label']} ajouté(e).", 'item' => $item], 201);
    }

    public function update(Request $request, string $type, int $id): JsonResponse
    {
        $config = $this->config($type);
        $item = $config['model']::findOrFail($id);
        $item->update($this->validated($request, $type, $item));
        ActivityLog::record('reference.modification', "{$config['label']} modifié(e) : {$item->name}", $item);

        return response()->json(['message' => "{$config['label']} modifié(e).", 'item' => $item]);
    }

    public function destroy(string $type, int $id): JsonResponse
    {
        $config = $this->config($type);
        $item = $config['model']::findOrFail($id);
        if ($item->books()->exists()) {
            return response()->json(['message' => 'Impossible de supprimer : des livres sont liés à cet élément.'], 422);
        }
        $item->delete();
        ActivityLog::record('reference.suppression', "{$config['label']} supprimé(e) : {$item->name}");

        return response()->json(['message' => "{$config['label']} supprimé(e)."]);
    }

    private function validated(Request $request, string $type, ?Model $item = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique($type, 'name')->ignore($item?->id)],
            ...self::TYPES[$type]['extra'],
        ]);
    }
}
