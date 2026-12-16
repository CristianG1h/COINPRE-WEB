<?php
/** COINPRE: envio transaccional directo desde Hostinger a Brevo (PHP 8+). */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function answer(int $status, bool $ok, string $message): never {
    http_response_code($status);
    echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    answer(405, false, 'Envía tu solicitud desde el formulario.');
}
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 16000) answer(413, false, 'La solicitud es demasiado larga.');

// Only first-party submissions. This complements form validation and rate limiting.
$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
$siteHost = strtolower(explode(':', (string)($_SERVER['HTTP_HOST'] ?? ''))[0]);
if ($origin !== '' && strtolower((string)parse_url($origin, PHP_URL_HOST)) !== $siteHost) answer(403, false, 'Origen no permitido.');
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') answer(403, false, 'Origen no permitido.');

$payload = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($payload) || json_last_error() !== JSON_ERROR_NONE) answer(400, false, 'Solicitud inválida.');
function input(array $data, string $key, int $max, bool $required = false): string {
    $value = $data[$key] ?? '';
    if (!is_string($value)) answer(422, false, 'Revisa los datos del formulario.');
    $value = trim($value);
    if (strlen($value) > $max || ($required && $value === '') || str_contains($value, "\0")) {
        answer(422, false, 'Completa correctamente los campos del formulario.');
    }
    return $value;
}

// A hidden honeypot field is already in the site's forms.
if (input($payload, 'website', 200) !== '') answer(422, false, 'No fue posible procesar la solicitud.');
$name = input($payload, 'name', 400, true);
$email = input($payload, 'email', 254, true);
$phone = input($payload, 'phone', 25, true);
$company = input($payload, 'company', 480);
$service = input($payload, 'service', 720, true);
$message = input($payload, 'message', 8000);
$source = input($payload, 'source', 150, true);
$formLabel = input($payload, 'form_label', 120);
$requestId = input($payload, 'request_id', 50, true);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email)
    || !preg_match('/^[+0-9 ()-]{7,25}$/D', $phone)
    || input($payload, 'terms', 1) !== '1' || input($payload, 'privacy', 1) !== '1') {
    answer(422, false, 'Comprueba tu correo, celular y las dos autorizaciones.');
}
if (!preg_match('/^(index|coinpre-[a-z-]+)\.html$/D', $source)) answer(422, false, 'Página no válida.');
if (!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iD', $requestId)) {
    answer(422, false, 'Identificador de solicitud no válido.');
}

// Secrets stay OUTSIDE public_html: domains/coinpresas.co/coinpre-mail-config.php
$configPath = dirname(__DIR__, 3) . '/coinpre-mail-config.php';
$config = is_file($configPath) ? require $configPath : null;
if (!is_array($config) || ($config['enabled'] ?? null) !== true) {
    answer(503, false, 'El formulario aún no está habilitado. Contáctanos por WhatsApp.');
}
$apiKey = (string)($config['brevo_api_key'] ?? '');
$sender = (string)($config['sender_email'] ?? '');
$senderName = (string)($config['sender_name'] ?? 'COINPRE');
$recipient = (string)($config['recipient_email'] ?? 'contacto@coinpresas.co');
if ($apiKey === '' || str_contains($apiKey, 'PEGA_AQUI') || !filter_var($sender, FILTER_VALIDATE_EMAIL)
    || !filter_var($recipient, FILTER_VALIDATE_EMAIL) || !function_exists('curl_init')) {
    answer(503, false, 'El servicio de correo no está configurado. Contáctanos por WhatsApp.');
}

// Two file locks prevent bursts and repeated sends if a browser retries.
$stateDir = sys_get_temp_dir() . '/coinpre-form-mail';
if (!is_dir($stateDir) && !@mkdir($stateDir, 0700, true) && !is_dir($stateDir)) {
    answer(503, false, 'El servicio está temporalmente ocupado. Intenta más tarde.');
}
$fingerprint = hash_hmac('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? ''), $apiKey);
$limitFile = @fopen($stateDir . '/ip-' . $fingerprint . '.json', 'c+');
if (!$limitFile || !flock($limitFile, LOCK_EX)) answer(503, false, 'Intenta de nuevo más tarde.');
$times = json_decode(stream_get_contents($limitFile), true);
$times = array_values(array_filter(is_array($times) ? $times : [],
    static fn($t): bool => is_int($t) && $t > time() - 3600));
if (count($times) >= 5) {
    flock($limitFile, LOCK_UN); fclose($limitFile);
    header('Retry-After: 3600');
    answer(429, false, 'Has realizado varias solicitudes. Intenta más tarde o escríbenos por WhatsApp.');
}
$times[] = time();
rewind($limitFile); ftruncate($limitFile, 0);
fwrite($limitFile, json_encode($times)); fflush($limitFile);
flock($limitFile, LOCK_UN); fclose($limitFile);

$requestHash = hash_hmac('sha256', strtolower($requestId) . '|' . strtolower($email), $apiKey);
$stateFile = @fopen($stateDir . '/req-' . $requestHash . '.json', 'c+');
if (!$stateFile || !flock($stateFile, LOCK_EX)) answer(503, false, 'Intenta de nuevo más tarde.');
$state = json_decode(stream_get_contents($stateFile), true);
if (!is_array($state)) $state = ['admin_sent' => false, 'client_sent' => false];

function sendBrevo(string $apiKey, array $body): bool {
    $curl = curl_init('https://api.brevo.com/v3/smtp/email');
    if (!$curl) return false;
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['api-key: ' . $apiKey, 'Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_TIMEOUT => 18,
        CURLOPT_FOLLOWLOCATION => false,
    ]);
    $result = curl_exec($curl);
    $status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);
    return $result !== false && $status >= 200 && $status < 300;
}
function saveState($file, array $state): void {
    rewind($file); ftruncate($file, 0);
    fwrite($file, json_encode($state)); fflush($file);
}
$from = ['name' => $senderName, 'email' => $sender];
$adminText = "Nueva solicitud desde COINPRE\n\n"
    . "Nombre: $name\nCorreo: $email\nCelular: $phone\nEmpresa: $company\n"
    . "Servicio: $service\nMensaje: $message\nFormulario: $formLabel\nPágina: $source\n"
    . "Aceptó términos y autorizó tratamiento de datos.\nReferencia: $requestId\n";
if (!$state['admin_sent']) {
    $state['admin_sent'] = sendBrevo($apiKey, [
        'sender' => $from,
        'to' => [['email' => $recipient]],
        'replyTo' => ['email' => $email, 'name' => $name],
        'subject' => 'Nueva solicitud web | COINPRE',
        'textContent' => $adminText,
    ]);
    saveState($stateFile, $state);
}
if (!$state['admin_sent']) {
    flock($stateFile, LOCK_UN); fclose($stateFile);
    answer(502, false, 'No pudimos enviar tu solicitud. Intenta de nuevo o contáctanos por WhatsApp.');
}

if (!$state['client_sent']) {
    $greeting = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $serviceSafe = htmlspecialchars($service, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $html = '<p>Hola, ' . $greeting . '.</p>'
        . '<p>Recibimos tu solicitud de <strong>' . $serviceSafe . '</strong> en COINPRE. '
        . 'Nuestro equipo la revisará y se comunicará contigo.</p>'
        . '<p>Este correo es una confirmación de recepción y no representa una reserva o inscripción confirmada.</p>'
        . '<p>Si necesitas ampliar la información, responde a este correo.</p><p>Equipo COINPRE</p>';
    $state['client_sent'] = sendBrevo($apiKey, [
        'sender' => $from,
        'to' => [['email' => $email, 'name' => $name]],
        'replyTo' => ['email' => $recipient, 'name' => 'COINPRE'],
        'subject' => 'Recibimos tu solicitud | COINPRE',
        'htmlContent' => $html,
        'textContent' => "Hola, $name.\n\nRecibimos tu solicitud de $service en COINPRE. Nuestro equipo la revisará y se comunicará contigo. Esta confirmación no representa una reserva o inscripción confirmada.\n\nEquipo COINPRE",
    ]);
    saveState($stateFile, $state);
}
$clientSent = (bool)$state['client_sent'];
flock($stateFile, LOCK_UN); fclose($stateFile);

// Best-effort deletion of old, anonymous throttle/deduplication records.
if (random_int(1, 100) === 1) {
    foreach (glob($stateDir . '/*.json') ?: [] as $old) {
        if (is_file($old) && filemtime($old) < time() - 14 * 86400) @unlink($old);
    }
}
answer(200, true, $clientSent
    ? '¡Solicitud enviada! Te enviamos una confirmación por correo. Revisa también spam.'
    : 'Tu solicitud llegó a COINPRE, pero no se pudo enviar la confirmación a tu correo.');
