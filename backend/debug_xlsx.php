<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'SimpleXLSX.php';
use Shuchkin\SimpleXLSX;

$file = 'c:/xampp/htdocs/Statement-Analyzer/attached_assets/Account_Statement_1779040327905.xlsx';

echo "Testing file: $file\n";

if ($xlsx = SimpleXLSX::parse($file)) {
    echo "Successfully parsed XLSX!\n";
    $rows = $xlsx->rows();
    echo "Found " . count($rows) . " rows.\n";
    
    echo "First 5 rows:\n";
    for ($i = 0; $i < min(5, count($rows)); $i++) {
        echo "Row $i: " . implode(' | ', array_filter($rows[$i])) . "\n";
    }
    
    // Test header detection logic
    $header_index = -1;
    foreach ($rows as $i => $row) {
        $row_str = strtolower(implode(' ', array_filter($row)));
        if (strpos($row_str, 'date') !== false && (strpos($row_str, 'particular') !== false || strpos($row_str, 'description') !== false || strpos($row_str, 'narration') !== false)) {
            $header_index = $i;
            break;
        }
    }
    
    if ($header_index !== -1) {
        echo "Detected header at index: $header_index\n";
        echo "Header row: " . implode(' | ', $rows[$header_index]) . "\n";
    } else {
        echo "Failed to detect header row.\n";
    }
    
} else {
    echo "Failed to parse XLSX.\n";
}
?>
