<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$request = $_SERVER['REQUEST_URI'];
$request_path = parse_url($request, PHP_URL_PATH);
$parts = explode('/', trim($request_path, '/'));

// Find where 'api.php' is in the path to determine the route
$api_index = array_search('api.php', $parts);
if ($api_index === false) {
    // If api.php is not in the path, it might be using pretty URLs or built-in server with -t
    $statements_index = array_search('statements', $parts);
    if ($statements_index === false) {
        http_response_code(404);
        echo json_encode(['error' => 'Not Found', 'path' => $request_path]);
        exit;
    }
    $action_index = $statements_index + 1;
} else {
    $action_index = $api_index + 2;
    if (!isset($parts[$api_index + 1]) || $parts[$api_index + 1] !== 'statements') {
        http_response_code(404);
        echo json_encode(['error' => 'Not Found', 'path' => $request_path]);
        exit;
    }
}

$action = $parts[$action_index] ?? null;
$sub_action = $parts[$action_index + 1] ?? null;
$param1 = $parts[$action_index + 2] ?? null;
$param2 = $parts[$action_index + 3] ?? null;

// Re-map for the switch statement if needed
$statement_id = $action; 

switch ($method) {
    case 'GET':
        if (!$action) {
            // GET /statements
            $stmt = $pdo->query("SELECT * FROM statements ORDER BY uploaded_at DESC");
            echo json_encode($stmt->fetchAll());
        } elseif ($action === 'upload') {
             // Should be POST, but checking for safety
             http_response_code(405);
        } else {
            // GET /statements/:id/...
            $statement_id = $action;
            
            if (!$sub_action) {
                // GET /statements/:id
                $stmt = $pdo->prepare("SELECT * FROM statements WHERE id = ?");
                $stmt->execute([$statement_id]);
                $meta = $stmt->fetch();
                
                if (!$meta) {
                    http_response_code(404);
                    echo json_encode(['error' => 'Statement not found']);
                    exit;
                }
                
                $stmt = $pdo->prepare("SELECT date, particulars, chq_no, withdrawal, deposit, balance FROM transactions WHERE statement_id = ?");
                $stmt->execute([$statement_id]);
                $transactions = $stmt->fetchAll();
                
                echo json_encode(['meta' => $meta, 'transactions' => $transactions]);
            } elseif ($sub_action === 'dashboard' || $sub_action === 'report') {
                // Re-implement analytics logic here or in a helper
                include 'analytics.php';
                echo json_encode(get_dashboard_data($pdo, $statement_id));
            } elseif ($sub_action === 'buckets') {
                $stmt = $pdo->prepare("SELECT * FROM custom_buckets WHERE statement_id = ?");
                $stmt->execute([$statement_id]);
                echo json_encode($stmt->fetchAll());
            } elseif ($sub_action === 'export') {
                $type = $param1 ?? 'excel';
                include 'export.php';
                if ($type === 'excel') {
                    handle_excel_export($pdo, $statement_id);
                } else {
                    handle_csv_export($pdo, $statement_id);
                }
            }
        }
        break;

    case 'POST':
        if ($action === 'upload') {
            // POST /statements/upload
            include 'upload.php';
            handle_upload($pdo);
        } elseif ($action && $sub_action === 'buckets') {
            // POST /statements/:id/buckets
            $statement_id = $action;
            $data = json_decode(file_get_contents('php://input'), true);
            $bucket_id = bin2hex(random_bytes(16));
            $stmt = $pdo->prepare("INSERT INTO custom_buckets (id, statement_id, name) VALUES (?, ?, ?)");
            $stmt->execute([$bucket_id, $statement_id, $data['name']]);
            echo json_encode(['id' => $bucket_id, 'name' => $data['name']]);
        }
        break;

    case 'PATCH':
        // Implementation for display-name and bucket updates
        $statement_id = $action;
        if ($sub_action === 'particulars') {
            $key = urldecode($param1);
            $field = $param2;
            $data = json_decode(file_get_contents('php://input'), true);
            
            if ($field === 'display-name') {
                $stmt = $pdo->prepare("INSERT INTO display_names (statement_id, particular_key, display_name) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)");
                $stmt->execute([$statement_id, $key, $data['displayName']]);
                echo json_encode(['success' => true]);
            } elseif ($field === 'bucket') {
                $stmt = $pdo->prepare("INSERT INTO bucket_assignments (statement_id, particular_key, bucket_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bucket_id = VALUES(bucket_id)");
                $stmt->execute([$statement_id, $key, $data['bucketId']]);
                echo json_encode(['success' => true]);
            }
        }
        break;
}
?>
