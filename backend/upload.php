<?php
require_once 'db.php';
require_once 'SimpleXLSX.php';
use Shuchkin\SimpleXLSX;

function handle_upload($pdo) {
    $json = file_get_contents('php://input');
    $data = json_decode($json, true);
    
    // Debug log
    file_put_contents('upload_debug.log', "Received upload request for: " . ($data['fileName'] ?? 'unknown') . "\n", FILE_APPEND);

    if (!$data || !isset($data['rows'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid data format. Expected JSON with "rows" array.']);
        return;
    }

    $file_name = $data['fileName'] ?? 'Uploaded Statement';
    $rows = $data['rows'];
    
    file_put_contents('upload_debug.log', "Total rows received: " . count($rows) . "\n", FILE_APPEND);

    if (empty($rows)) {
        http_response_code(400);
        echo json_encode(['error' => 'File is empty']);
        return;
    }

    // Try to find header row with more flexible matching
    $header_index = -1;
    foreach ($rows as $i => $row) {
        if (!is_array($row)) continue;
        $row_str = strtolower(implode(' ', array_filter($row)));
        if (strpos($row_str, 'date') !== false && 
           (strpos($row_str, 'particular') !== false || 
            strpos($row_str, 'description') !== false || 
            strpos($row_str, 'narration') !== false ||
            strpos($row_str, 'remark') !== false)) {
            $header_index = $i;
            break;
        }
    }
    
    file_put_contents('upload_debug.log', "Header index found: $header_index\n", FILE_APPEND);

    if ($header_index === -1) {
        // Log first few rows to see what they look like
        $sample = array_slice($rows, 0, 5);
        file_put_contents('upload_debug.log', "Failed to find header. First 5 rows: " . json_encode($sample) . "\n", FILE_APPEND);
        http_response_code(400);
        echo json_encode(['error' => 'Could not find header row with "Date" and "Particulars/Description/Narration" columns.']);
        return;
    }

    $headers = array_map(function($h) { return strtolower(trim((string)$h)); }, $rows[$header_index]);
    file_put_contents('upload_debug.log', "Headers detected: " . implode(', ', $headers) . "\n", FILE_APPEND);
    
    $col_map = [
        'date' => -1,
        'particulars' => -1,
        'chq_no' => -1,
        'withdrawal' => -1,
        'deposit' => -1,
        'balance' => -1
    ];

    foreach ($headers as $idx => $h) {
        if ($h === 'date' || strpos($h, 'date(') !== false) $col_map['date'] = $idx;
        if (strpos($h, 'particular') !== false || strpos($h, 'description') !== false || strpos($h, 'narration') !== false || strpos($h, 'remark') !== false) $col_map['particulars'] = $idx;
        if (strpos($h, 'chq') !== false || strpos($h, 'ref') !== false || strpos($h, 'instrument') !== false) $col_map['chq_no'] = $idx;
        if (strpos($h, 'withdrawal') !== false || strpos($h, 'debit') !== false) $col_map['withdrawal'] = $idx;
        if (strpos($h, 'deposit') !== false || strpos($h, 'credit') !== false) $col_map['deposit'] = $idx;
        if (strpos($h, 'balance') !== false) $col_map['balance'] = $idx;
    }
    
    // Log col map for debugging
    file_put_contents('upload_debug.log', "Column mapping: " . json_encode($col_map) . "\n", FILE_APPEND);

    // Fallback for date if exact match not found
    if ($col_map['date'] === -1) {
        foreach ($headers as $idx => $h) {
            if (strpos($h, 'date') !== false) {
                $col_map['date'] = $idx;
                break;
            }
        }
    }

    if ($col_map['date'] === -1 || $col_map['particulars'] === -1) {
        http_response_code(400);
        echo json_encode(['error' => 'Required columns (Date and Particulars) not identified. Headers found: ' . implode(', ', $headers)]);
        return;
    }

    $transactions = [];
    for ($i = $header_index + 1; $i < count($rows); $i++) {
        $row = $rows[$i];
        if (!is_array($row) || empty(array_filter($row))) continue;

        $date_raw = trim((string)($row[$col_map['date']] ?? ''));
        
        // Skip rows that don't have a date (likely continuation of previous narration)
        if (!$date_raw) {
            if (!empty($transactions) && $col_map['particulars'] !== -1) {
                $extra_narration = trim((string)($row[$col_map['particulars']] ?? ''));
                if ($extra_narration) {
                    $transactions[count($transactions)-1]['particulars'] .= " " . $extra_narration;
                }
            }
            continue;
        }
        
        // Handle Excel numeric dates if they come through
        if (is_numeric($date_raw) && $date_raw > 30000) {
            $date = date('Y-m-d', ($date_raw - 25569) * 86400);
        } else {
            $timestamp = strtotime($date_raw);
            if (!$timestamp) {
                // Try DD/MM/YYYY format specifically if strtotime fails
                if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/', $date_raw, $m)) {
                    $date = sprintf('%04d-%02d-%02d', $m[3] < 100 ? 2000 + $m[3] : $m[3], $m[2], $m[1]);
                } else {
                    continue; // Still can't parse date, skip
                }
            } else {
                $date = date('Y-m-d', $timestamp);
            }
        }

        $transactions[] = [
            'date' => $date,
            'particulars' => (string)($row[$col_map['particulars']] ?? ''),
            'chq_no' => $col_map['chq_no'] !== -1 ? (string)($row[$col_map['chq_no']] ?? '') : '',
            'withdrawal' => $col_map['withdrawal'] !== -1 ? floatval(str_replace([' ', ','], '', (string)($row[$col_map['withdrawal']] ?? 0))) : 0,
            'deposit' => $col_map['deposit'] !== -1 ? floatval(str_replace([' ', ','], '', (string)($row[$col_map['deposit']] ?? 0))) : 0,
            'balance' => $col_map['balance'] !== -1 ? floatval(str_replace([' ', ','], '', (string)($row[$col_map['balance']] ?? 0))) : 0
        ];
    }
    
    file_put_contents('upload_debug.log', "Total transactions identified: " . count($transactions) . "\n", FILE_APPEND);


    $id = bin2hex(random_bytes(16));
    $uploaded_at = date('Y-m-d H:i:s');
    
    $dates = array_column($transactions, 'date');
    sort($dates);
    $date_from = $dates[0] ?? null;
    $date_to = end($dates) ?? null;

    try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare("INSERT INTO statements (id, file_name, uploaded_at, row_count, date_from, date_to) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([$id, $file_name, $uploaded_at, count($transactions), $date_from, $date_to]);

        $stmt = $pdo->prepare("INSERT INTO transactions (statement_id, date, particulars, chq_no, withdrawal, deposit, balance) VALUES (?, ?, ?, ?, ?, ?, ?)");
        foreach ($transactions as $t) {
            $stmt->execute([$id, $t['date'], $t['particulars'], $t['chq_no'], $t['withdrawal'], $t['deposit'], $t['balance']]);
        }
        $pdo->commit();
        echo json_encode(['id' => $id, 'rowCount' => count($transactions)]);
    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}
?>
