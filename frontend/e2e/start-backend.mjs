// Démarre l'API Laravel pour les tests de bout en bout (multiplateforme).
// 1. recrée la base "bibliotheque_e2e" avec les données de démonstration ; 2. lance le serveur sur le port 8001.
import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const backend = fileURLToPath(new URL('../../backend', import.meta.url))
const php = process.env.PHP_BINARY ?? 'php'
const env = {
  ...process.env,
  DB_DATABASE: 'bibliotheque_e2e',
  SANCTUM_STATEFUL_DOMAINS: 'localhost:5174',
  FRONTEND_URL: 'http://localhost:5174',
  MAIL_MAILER: 'log',
  // Les tests se connectent très souvent : limites relevées UNIQUEMENT pour cette instance de test
  LOGIN_THROTTLE: '500',
  API_THROTTLE: '5000',
  // Assistant : mode hors ligne (réponses déterministes, aucun appel payant à l'API IA)
  CHATBOT_AI_ENABLED: 'false',
  CHATBOT_PER_MINUTE: '500',
}

const migrate = spawnSync(php, ['artisan', 'migrate:fresh', '--seed', '--force'], { cwd: backend, env, stdio: 'inherit' })
if (migrate.status !== 0) process.exit(migrate.status ?? 1)

const router = join(backend, 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')
const server = spawn(php, ['-d', `upload_tmp_dir=${tmpdir()}`, '-d', 'display_errors=0', '-S', '127.0.0.1:8001', router], {
  cwd: join(backend, 'public'), env, stdio: 'inherit',
})
const stop = () => server.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
server.on('exit', (code) => process.exit(code ?? 0))
