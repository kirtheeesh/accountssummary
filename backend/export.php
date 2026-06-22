<?php
require_once 'db.php';

function handle_csv_export($pdo, $statement_id) {
    $stmt = $pdo->prepare("SELECT * FROM transactions WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    $transactions = $stmt->fetchAll();

    header('Content-Type: text/csv');
    header('Content-Disposition: attachment; filename="transactions.csv"');

    $output = fopen('php://output', 'w');
    fputcsv($output, ['Date', 'Particulars', 'Chq No', 'Withdrawal', 'Deposit', 'Balance']);

    foreach ($transactions as $t) {
        fputcsv($output, [$t['date'], $t['particulars'], $t['chq_no'], $t['withdrawal'], $t['deposit'], $t['balance']]);
    }
    fclose($output);
}

function handle_excel_export($pdo, $statement_id) {
    // For simplicity, we serve CSV even for Excel if library is not present,
    // or we could use a simple HTML table which Excel can open.
    header('Content-Type: application/vnd.ms-excel');
    header('Content-Disposition: attachment; filename="report.xls"');

    echo "<table border='1'>";
    echo "<tr><th>Date</th><th>Particulars</th><th>Chq No</th><th>Withdrawal</th><th>Deposit</th><th>Balance</th></tr>";

    $stmt = $pdo->prepare("SELECT * FROM transactions WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    while ($t = $stmt->fetch()) {
        echo "<tr>";
        echo "<td>{$t['date']}</td>";
        echo "<td>{$t['particulars']}</td>";
        echo "<td>{$t['chq_no']}</td>";
        echo "<td>{$t['withdrawal']}</td>";
        echo "<td>{$t['deposit']}</td>";
        echo "<td>{$t['balance']}</td>";
        echo "</tr>";
    }
    echo "</table>";
}
?>
