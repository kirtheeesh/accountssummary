<?php /** @noinspection MultiAssignmentUsageInspection */

namespace Shuchkin;

use SimpleXMLElement;

/**
 *    SimpleXLSX php class
 *    MS Excel 2007+ workbooks reader
 *
 * Copyright (c) 2012 - 2022 SimpleXLSX
 *
 * @category   SimpleXLSX
 * @package    SimpleXLSX
 * @copyright  Copyright (c) 2012 - 2022 SimpleXLSX (https://github.com/shuchkin/simplexlsx/)
 * @license    MIT
 */

class SimpleXLSX
{
    // Simplified version for the task
    public static $CF = [0 => 'General', 1 => '0', 2 => '0.00', 3 => '#,##0', 4 => '#,##0.00'];
    public $nf = [];
    public $cellFormats = [];
    public $datetimeFormat = 'Y-m-d H:i:s';
    public $debug;
    public $activeSheet = 0;
    public $sheets;
    public $sheetFiles = [];
    public $sheetMetaData = [];
    public $sharedstrings;
    public $package;
    public $date1904 = 0;
    public $errno = 0;
    public $error = false;

    public function __construct($filename = null, $is_data = null, $debug = null)
    {
        if ($debug !== null) $this->debug = $debug;
        $this->package = ['filename' => '', 'mtime' => 0, 'size' => 0, 'comment' => '', 'entries' => []];
        if ($filename && $this->unzip($filename, $is_data)) $this->parseEntries();
    }

    public static function parse($filename, $is_data = false, $debug = false)
    {
        $xlsx = new self($filename, $is_data, $debug);
        if ($xlsx->success()) return $xlsx;
        return false;
    }

    public function success() { return !$this->error; }

    public function rows($worksheetIndex = 0)
    {
        $ws = $this->sheets[$worksheetIndex];
        $rows = [];
        foreach ($ws->sheetData->row as $row) {
            $r = [];
            foreach ($row->c as $c) {
                $r[] = $this->value($c);
            }
            $rows[] = $r;
        }
        return $rows;
    }

    public function value($cell)
    {
        $dataType = (string)$cell['t'];
        $value = (string)$cell->v;
        if ($dataType === 's') {
            return $this->sharedstrings[(int)$value];
        }
        return $value;
    }

    public function unzip($filename, $is_data = false)
    {
        $vZ = $is_data ? $filename : file_get_contents($filename);
        $aE = explode("\x50\x4b\x03\x04", $vZ);
        array_shift($aE);
        foreach ($aE as $entry) {
            $nF = unpack('v', substr($entry, 22, 2))[1];
            $name = substr($entry, 26, $nF);
            $data = substr($entry, 26 + $nF + unpack('v', substr($entry, 24, 2))[1]);
            // Simplified decompression check
            $cm = unpack('v', substr($entry, 4, 2))[1];
            if ($cm === 8) $data = gzinflate(substr($data, 0, unpack('V', substr($entry, 14, 4))[1]));
            $this->package['entries'][] = ['name' => $name, 'data' => $data];
        }
        return true;
    }

    public function parseEntries()
    {
        $this->sharedstrings = [];
        $this->sheets = [];
        foreach ($this->package['entries'] as $entry) {
            if ($entry['name'] === 'xl/sharedStrings.xml') {
                $xml = simplexml_load_string($entry['data']);
                foreach ($xml->si as $si) $this->sharedstrings[] = (string)$si->t;
            }
            if (preg_match('/xl\/worksheets\/sheet\d+\.xml/', $entry['name'])) {
                $this->sheets[] = simplexml_load_string($entry['data']);
            }
        }
    }
}
?>
