<?php

namespace App\Notifications;

use App\Support\Settings;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

// Une seule classe de notification pour toute l'application.
// "type" indique l'événement : inscription, emprunt, rappel, retard, retour, reservation_disponible,
// reservation_expiree, penalite, adhesion_expiration, ...
class LibraryNotification extends Notification
{
    public function __construct(
        public string $kind,
        public string $title,
        public string $message,
        public ?string $link = null,
    ) {}

    // Toujours dans l'application ; par e-mail si activé par l'administrateur ET par l'utilisateur.
    public function via(object $notifiable): array
    {
        $channels = ['database'];
        if (Settings::get('email_notifications_enabled') && ($notifiable->email_notifications ?? true)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->title.' — '.Settings::get('library_name'))
            ->greeting('Bonjour '.$notifiable->name.',')
            ->line($this->message)
            ->salutation('L\'équipe '.Settings::get('library_name'));

        if ($this->link) {
            $mail->action('Voir dans l\'application', rtrim(config('app.frontend_url'), '/').$this->link);
        }

        return $mail;
    }

    public function toArray(object $notifiable): array
    {
        return ['kind' => $this->kind, 'title' => $this->title, 'message' => $this->message, 'link' => $this->link];
    }
}
