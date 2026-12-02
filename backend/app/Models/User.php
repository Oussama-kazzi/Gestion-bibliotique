<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

// Compte de connexion. Le rôle détermine les droits : admin, bibliothecaire ou adherent.
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ADMIN = 'admin';

    public const LIBRARIAN = 'bibliothecaire';

    public const MEMBER = 'adherent';

    protected $fillable = [
        'role_id', 'name', 'email', 'phone', 'password', 'is_active', 'theme', 'email_notifications', 'last_login_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    // Valeurs par défaut (identiques à celles de la base) pour un utilisateur tout juste créé
    protected $attributes = ['role_id' => 3, 'is_active' => true, 'theme' => 'system', 'email_notifications' => true];

    protected $with = ['role'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'email_notifications' => 'boolean',
        ];
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function member(): HasOne
    {
        return $this->hasOne(Member::class);
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role?->name, $roles, true);
    }

    public function isStaff(): bool
    {
        return $this->hasRole(self::ADMIN, self::LIBRARIAN);
    }
}
