<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Services\MemberService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RegistrationController extends Controller
{
    public function track(Request $request)
    {
        $token = $request->validate(['token' => ['required', 'string', 'size:48']])['token'];
        return response()->json(DB::table('registrations')->where('tracking_hash', hash('sha256', $token))
            ->firstOrFail(['status', 'payment_status', 'reason']))->header('Cache-Control', 'no-store');
    }

    public function index()
    {
        return DB::table('registrations as r')->join('users as u', 'u.id', '=', 'r.user_id')
            ->orderByRaw("CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END")->orderByDesc('r.created_at')->orderByDesc('r.id')->paginate(20, [
                'r.id', 'r.first_name', 'r.last_name', 'u.email', 'u.phone', 'r.address', 'r.amount',
                'r.method', 'r.proof_type', 'r.status', 'r.payment_status', 'r.reason', 'r.created_at',
            ]);
    }

    public function proof(int $id)
    {
        $row = DB::table('registrations')->where('id', $id)->whereNotNull('proof')->firstOrFail(['proof', 'proof_type']);
        $ext = match ($row->proof_type) { 'application/pdf' => 'pdf', 'image/png' => 'png', default => 'jpg' };
        return response(base64_decode($row->proof), 200, [
            'Content-Type' => $row->proof_type, 'Cache-Control' => 'private, no-store',
            'Content-Disposition' => "attachment; filename=justificatif-{$id}.{$ext}", 'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function review(Request $request, int $id, MemberService $service)
    {
        $data = $request->validate(['action' => ['required', 'in:confirm,approve,reject'], 'reason' => ['required_if:action,reject', 'nullable', 'string', 'max:500']]);
        DB::transaction(function () use ($request, $id, $data, $service) {
            $query = DB::table('registrations')->where('id', $id);
            $row = $query->lockForUpdate()->firstOrFail(['status', 'user_id', 'payment_status', 'first_name', 'last_name', 'address', 'amount']);
            abort_unless($row->status === 'pending', 409, 'Cette demande a déjà été traitée.');
            $user = User::findOrFail($row->user_id);
            $staff = $request->user();
            switch ($data['action']) {
                case 'confirm':
                    abort_if($row->payment_status === 'confirmed', 409, 'Paiement déjà confirmé.');
                    $changes = ['payment_status' => 'confirmed', 'confirmed_by' => $staff->id, 'confirmed_at' => now()];
                    break;
                case 'approve':
                    abort_unless($row->payment_status === 'confirmed', 422, 'Confirmez d’abord le paiement.');
                    $user->update(['is_active' => true]);
                    $service->register([...get_object_vars($row), 'phone' => $user->phone], null, $staff, $user);
                    $changes = ['status' => 'approved', 'reviewed_by' => $staff->id];
                    break;
                case 'reject':
                    $changes = ['status' => 'rejected', 'reason' => $data['reason'], 'reviewed_by' => $staff->id,
                        'payment_status' => $row->payment_status === 'confirmed' ? 'confirmed' : 'rejected'];
                    break;
            }
            $query->update([...$changes, 'updated_at' => now()]);
            ActivityLog::record('inscription.'.$data['action'], "Demande #{$id} — {$user->name}", $user, $changes);
        });
        return response()->noContent();
    }
}
