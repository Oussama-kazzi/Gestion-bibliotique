<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1f2937; }
        h1 { font-size: 18px; margin: 0 0 4px; color: #1e3a8a; }
        .meta { color: #6b7280; margin-bottom: 14px; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #eef2ff; color: #1e3a8a; text-align: left; padding: 6px; border-bottom: 1px solid #c7d2fe; }
        td { padding: 5px 6px; border-bottom: 1px solid #e5e7eb; }
        tr:nth-child(even) td { background: #f9fafb; }
        .footer { margin-top: 12px; color: #6b7280; }
    </style>
</head>
<body>
    <h1>{{ $library }} — {{ $title }}</h1>
    <div class="meta">{{ $period }} · Généré le {{ $generatedAt }} · {{ count($rows) }} ligne(s)</div>
    <table>
        <thead>
            <tr>@foreach ($columns as $label)<th>{{ $label }}</th>@endforeach</tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>@foreach (array_keys($columns) as $key)<td>{{ $row[$key] }}</td>@endforeach</tr>
            @empty
                <tr><td colspan="{{ count($columns) }}">Aucune donnée pour cette période.</td></tr>
            @endforelse
        </tbody>
    </table>
    <div class="footer">Document généré automatiquement par {{ $library }}.</div>
</body>
</html>
