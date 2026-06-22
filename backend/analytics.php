<?php

function get_dashboard_data($pdo, $statement_id) {
    // Fetch transactions
    $stmt = $pdo->prepare("SELECT * FROM transactions WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    $transactions = $stmt->fetchAll();

    // Fetch display names and bucket assignments
    $stmt = $pdo->prepare("SELECT particular_key, display_name FROM display_names WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    $displayNames = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

    $stmt = $pdo->prepare("SELECT particular_key, bucket_id FROM bucket_assignments WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    $bucketAssignments = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

    $stmt = $pdo->prepare("SELECT id, name FROM custom_buckets WHERE statement_id = ?");
    $stmt->execute([$statement_id]);
    $customBuckets = $stmt->fetchAll();

    // Grouping logic
    $groups = [];
    foreach ($transactions as $tx) {
        $key = strtolower(trim($tx['particulars'])); // Simplified normalization
        if (!isset($groups[$key])) {
            $groups[$key] = [
                'key' => $key,
                'originalParticular' => $tx['particulars'],
                'displayName' => $displayNames[$key] ?? $tx['particulars'],
                'totalDebit' => 0,
                'totalCredit' => 0,
                'transactionCount' => 0,
                'bucket' => $bucketAssignments[$key] ?? 'unassigned',
                'transactions' => []
            ];
        }
        $groups[$key]['totalDebit'] += $tx['withdrawal'];
        $groups[$key]['totalCredit'] += $tx['deposit'];
        $groups[$key]['transactionCount']++;
        $groups[$key]['transactions'][] = $tx;
    }

    $groupedParticulars = array_values($groups);
    usort($groupedParticulars, function($a, $b) { return $b['totalDebit'] <=> $a['totalDebit']; });

    // KPI calculation
    $totalDebit = array_sum(array_column($transactions, 'withdrawal'));
    $totalCredit = array_sum(array_column($transactions, 'deposit'));
    $netFlow = $totalCredit - $totalDebit;

    $dailyTrendMap = [];
    foreach ($transactions as $tx) {
        $date = $tx['date'];
        if (!isset($dailyTrendMap[$date])) {
            $dailyTrendMap[$date] = ['date' => $date, 'debit' => 0, 'credit' => 0, 'net' => 0];
        }
        $dailyTrendMap[$date]['debit'] += $tx['withdrawal'];
        $dailyTrendMap[$date]['credit'] += $tx['deposit'];
        $dailyTrendMap[$date]['net'] = $dailyTrendMap[$date]['credit'] - $dailyTrendMap[$date]['debit'];
    }
    ksort($dailyTrendMap);
    $dailyTrend = array_values($dailyTrendMap);

    // Bucket calculation
    $allBuckets = [
        ['id' => 'unassigned', 'name' => 'Unassigned'],
        ['id' => 'my-account', 'name' => 'My Account'],
        ['id' => 'other-account', 'name' => 'Other Account']
    ];
    $allBuckets = array_merge($allBuckets, $customBuckets);

    $bucketStats = [];
    foreach ($allBuckets as $b) {
        $bId = $b['id'];
        $bGroups = array_filter($groupedParticulars, function($g) use ($bId) { return $g['bucket'] === $bId; });
        $bDebit = array_sum(array_column($bGroups, 'totalDebit'));
        $bCredit = array_sum(array_column($bGroups, 'totalCredit'));
        $bucketStats[] = [
            'id' => $bId,
            'name' => $b['name'],
            'totalDebit' => $bDebit,
            'totalCredit' => $bCredit,
            'netAmount' => $bCredit - $bDebit,
            'groupCount' => count($bGroups),
            'transactionCount' => array_sum(array_column($bGroups, 'transactionCount'))
        ];
    }

    return [
        'kpi' => [
            'totalTransactions' => count($transactions),
            'totalDebit' => $totalDebit,
            'totalCredit' => $totalCredit,
            'netFlow' => $netFlow,
            'uniqueParticulars' => count($groupedParticulars)
        ],
        'debitCreditOverview' => [['label' => 'Overview', 'debit' => $totalDebit, 'credit' => $totalCredit]],
        'topDebitParticulars' => array_slice(array_map(function($g) { return ['label' => $g['displayName'], 'debit' => $g['totalDebit'], 'credit' => $g['totalCredit']]; }, $groupedParticulars), 0, 10),
        'topCreditParticulars' => array_slice(array_map(function($g) { return ['label' => $g['displayName'], 'debit' => $g['totalDebit'], 'credit' => $g['totalCredit']]; }, array_reverse($groupedParticulars)), 0, 10), // This is wrong, should sort by credit
        'dailyTrend' => $dailyTrend,
        'bucketDistribution' => $bucketStats,
        'groupedParticulars' => $groupedParticulars
    ];
}
?>
