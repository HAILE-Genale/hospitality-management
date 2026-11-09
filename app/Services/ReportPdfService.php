<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Pdf;

/**
 * Renders a report dataset into a polished PDF file with summary cards,
 * bar/pie charts, and a styled data table.
 */
class ReportPdfService
{
    protected Pdf $pdf;
    protected float $pageW;
    protected float $pageH;
    protected float $margin = 36;
    protected float $cursor = 0;
    protected string $font = 'Helvetica';
    protected string $bold = 'Helvetica-Bold';
    protected string $italic = 'Helvetica-Oblique';

    protected const GOLD = [212, 175, 55];
    protected const DARK = [22, 28, 43];
    protected const LIGHT = [150, 156, 174];
    protected const FADED = [216, 219, 228];
    protected const SUCCESS = [52, 211, 153];
    protected const DANGER = [239, 68, 68];
    protected const BLUE = [96, 165, 250];
    protected const PURPLE = [167, 139, 250];
    protected const PINK = [244, 114, 182];
    protected const TEAL = [45, 212, 191];
    protected const ORANGE = [251, 146, 60];

    public function __construct(?Pdf $pdf = null)
    {
        $this->pdf = $pdf ?? new Pdf();
        $this->pageW = $this->pdf->w;
        $this->pageH = $this->pdf->h;
        $this->cursor = $this->margin;
    }

    public function render(array $report, string $branchName, string $from, string $to, string $currency = 'ETB'): string
    {
        $title = $report['title'] ?? 'Report';
        $summary = $report['summary'] ?? [];
        $columns = $report['columns'] ?? [];
        $rows = $report['rows'] ?? [];

        $this->header($title, $branchName, $from, $to, $currency);
        $this->summaryCards($summary, $currency);
        $this->chartPanels($report['_charts'] ?? [], $title);
        $this->dataTable($title, $columns, $rows);

        return $this->pdf->output($title . '.pdf');
    }

    /**
     * Render a comprehensive multi-page PDF covering every report type:
     * a cover page, then one section per report (summary cards, charts, table).
     */
    public function renderFull(array $reports, string $branchName, string $from, string $to, string $currency = 'ETB', ?array $stats = null): string
    {
        $this->cover($reports, $branchName, $from, $to, $currency, $stats);
        $total = count($reports);
        foreach ($reports as $i => $report) {
            $this->pdf->newPage();
            $this->brandHeader();
            $this->sectionTitle($report['title'] ?? 'Report', $i + 1, $total);
            $this->summaryCards($report['summary'] ?? [], $currency);
            $this->chartPanels($report['_charts'] ?? [], $report['title'] ?? '');
            $this->dataTable($report['title'] ?? 'Report', $report['columns'] ?? [], $report['rows'] ?? []);
        }
        $this->footer();
        return $this->pdf->output('full_business_report.pdf');
    }

    /* ───────────────────────── sections ───────────────────────── */

    protected function header(string $title, string $branch, string $from, string $to, string $currency): void
    {
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;
        $right = $this->pageW - $this->margin;

        // Brand strip
        $p->setFillColor(...self::DARK);
        $p->rect(0, 0, $this->pageW, 88, 'F');
        $p->setFillColor(...self::GOLD);
        $p->rect(0, 88, $this->pageW, 2.4, 'F');

        // Wordmark (flush left / flush right on the same baseline)
        $p->setTextColor(...self::GOLD);
        $p->text($this->bold, 20, $this->margin, 30, 'HOSPITALITY');
        $p->setTextColor(...self::FADED);
        $p->text($this->font, 10, $right, 30, 'MANAGEMENT SYSTEM', ['align' => 'right']);

        // Branch (left) and date range (right) on a shared baseline
        $range = date('M j, Y', strtotime($from)) . '  —  ' . date('M j, Y', strtotime($to));
        $rangeW = $p->getStringWidth($this->font, 9.5, $range);
        $branchMax = max(20, $w - $rangeW - 16);
        $p->setTextColor(...self::FADED);
        $p->text($this->font, 9.5, $this->margin, 48, $this->fit($branch, $this->font, 9.5, $branchMax));
        $p->text($this->font, 9.5, $right, 48, $range, ['align' => 'right']);

        // Title
        $p->setTextColor(255, 255, 255);
        $p->text($this->bold, 15, $this->margin, 64, $this->fit($title, $this->bold, 15, $w));

        $this->cursor = 118;
    }

    /** Slim brand strip used at the top of every content page in the full report. */
    protected function brandHeader(): void
    {
        $p = $this->pdf;
        $p->setFillColor(...self::DARK);
        $p->rect(0, 0, $this->pageW, 66, 'F');
        $p->setFillColor(...self::GOLD);
        $p->rect(0, 66, $this->pageW, 2, 'F');
        $p->setTextColor(...self::GOLD);
        $p->text($this->bold, 14, $this->margin, 20, 'HOSPITALITY');
        $p->setTextColor(...self::FADED);
        $p->text($this->font, 8.5, $this->pageW - $this->margin, 20, 'MANAGEMENT SYSTEM', ['align' => 'right']);
        $this->cursor = 92;
    }

    /** Gold-accented banner identifying each report section, with its position. */
    protected function sectionTitle(string $title, int $num, int $total): void
    {
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;
        $y = $this->cursor;
        $p->setFillColor(28, 36, 54);
        $p->rect($this->margin, $y, $w, 42, 'F');
        $p->setFillColor(...self::GOLD);
        $p->rect($this->margin, $y, 3, 42, 'F');
        $p->setTextColor(...self::GOLD);
        $p->text($this->bold, 8, $this->margin + 16, $y + 12, strtoupper('Section ' . $num . ' of ' . $total));
        $p->setTextColor(255, 255, 255);
        $p->text($this->bold, 15, $this->margin + 16, $y + 29, $this->fit(strtoupper($title), $this->bold, 15, $w - 32));
        $this->cursor = $y + 52;
    }

    /** Full-page branded cover for the comprehensive business report. */
    protected function cover(array $reports, string $branch, string $from, string $to, string $currency, ?array $stats = null): void
    {
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;
        $c = $this->pageW / 2;
        $fx = $this->margin - 12;
        $fw = $this->pageW - $fx * 2;

        $p->setFillColor(...self::DARK);
        $p->rect(0, 0, $this->pageW, $this->pageH, 'F');

        $p->setFillColor(...self::GOLD);
        $p->rect($fx, 58, $fw, 1.4, 'F');
        $p->rect($fx, $this->pageH - 108, $fw, 1.4, 'F');

        $p->setTextColor(...self::GOLD);
        $p->text($this->bold, 34, $c, 196, 'HOSPITALITY', ['align' => 'center']);
        $p->setTextColor(...self::FADED);
        $p->text($this->font, 13, $c, 219, 'MANAGEMENT   SYSTEM', ['align' => 'center']);

        $p->setTextColor(255, 255, 255);
        $p->text($this->bold, 24, $c, 262, 'COMPREHENSIVE BUSINESS REPORT', ['align' => 'center']);
        $p->setFillColor(...self::GOLD);
        $p->rect($c - 110, 276, 220, 1.6, 'F');

        $range = date('M j, Y', strtotime($from)) . '  —  ' . date('M j, Y', strtotime($to));
        $p->setTextColor(255, 255, 255);
        $p->text($this->bold, 14, $c, 308, $range, ['align' => 'center']);
        $p->setTextColor(...self::FADED);
        $p->text($this->font, 12, $c, 334, $branch, ['align' => 'center']);
        $p->text($this->font, 10, $c, 360, 'Generated ' . date('M j, Y H:i') . '   •   Currency: ' . $currency, ['align' => 'center']);

        $contentsTop = $stats ? 472 : 430;
        if ($stats) {
            $this->coverKpis($stats, $currency);
        }

        $p->setTextColor(...self::GOLD);
        $p->text($this->bold, 12, $c, $contentsTop, 'CONTENTS', ['align' => 'center']);
        $p->setFillColor(...self::GOLD);
        $p->rect($c - 55, $contentsTop + 4, 110, 1, 'F');

        $ly = $contentsTop + 22;
        foreach ($reports as $i => $r) {
            $num = str_pad((string)($i + 1), 2, '0', STR_PAD_LEFT);
            $title = $r['title'] ?? 'Report';
            $count = count($r['rows'] ?? []);
            $left = $this->margin + 14;
            $p->setFillColor(...($i % 2 === 0 ? self::GOLD : self::BLUE));
            $p->rect($left, $ly - 9, 6, 6, 'F');
            $p->setTextColor(...self::FADED);
            $p->text($this->font, 11, $left + 14, $ly, $num . '   ' . $this->fit($title, $this->font, 11, $w - 150));
            $p->setTextColor(...self::LIGHT);
            $p->text($this->font, 9.5, $this->pageW - $this->margin - 14, $ly, $count . ' records', ['align' => 'right']);
            $ly += 22;
        }

        $p->setTextColor(...self::LIGHT);
        $p->text($this->font, 8.5, $c, $this->pageH - 60, 'Prepared for internal management use only', ['align' => 'center']);
    }

    /** Compact KPI callout strip on the cover page. */
    protected function coverKpis(array $stats, string $currency): void
    {
        $p = $this->pdf;
        $c = $this->pageW / 2;
        $items = [
            ['Total revenue', ($this->fmt((float)($stats['revenue'] ?? 0), $currency)), self::GOLD],
            ['Total orders', (string)(int)($stats['total'] ?? 0), self::BLUE],
        ];

        $cardW = 210; $gap = 26; $h = 48; $y = 396;
        $totalW = $cardW * count($items) + $gap * (count($items) - 1);
        $x0 = $c - $totalW / 2;
        foreach ($items as $i => $it) {
            $x = $x0 + $i * ($cardW + $gap);
            $p->setFillColor(30, 38, 58);
            $p->rect($x, $y, $cardW, $h, 'F');
            $p->setFillColor(...$it[2]);
            $p->rect($x, $y, 3, $h, 'F');
            $p->setTextColor(...self::FADED);
            $p->text($this->font, 8, $x + 14, $y + 16, strtoupper($it[0]));
            $p->setTextColor(255, 255, 255);
            [$vtxt, $vsize] = $this->fitValue($it[1], $cardW - 30);
            $p->text($this->bold, $vsize, $x + 14, $y + 34, $vtxt);
        }
    }

    protected function summaryCards(array $summary, string $currency): void
    {
        if (!$summary) return;
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;
        $count = count($summary);
        $gap = 10;
        $cardW = ($w - $gap * ($count - 1)) / max(1, $count);
        $cardH = 52;

        $palette = [self::GOLD, self::BLUE, self::SUCCESS, self::PURPLE, self::ORANGE, self::PINK];
        $i = 0;
        foreach ($summary as $label => $value) {
            $x = $this->margin + $i * ($cardW + $gap);
            $color = $palette[$i % count($palette)];

            $p->setFillColor(...self::DARK);
            $p->rect($x, $this->cursor, $cardW, $cardH, 'F');
            $p->setFillColor(...$color);
            $p->rect($x, $this->cursor, 3, $cardH, 'F');

            $p->setTextColor(...self::FADED);
            $label = strtoupper((string)$label);
            $p->text($this->font, 7, $x + 12, $this->cursor + 18, $this->fit($label, $this->font, 7, $cardW - 24));

            // Monetary totals come through as floats from SUM(); plain counts are ints.
            $isMoney = is_float($value);
            [$valueTxt, $valueSize] = $this->fitValue($this->fmt($value, $isMoney ? $currency : ''), $cardW - 24);
            $p->setTextColor(255, 255, 255);
            $p->text($this->bold, $valueSize, $x + 12, $this->cursor + 38, $valueTxt);
            $i++;
        }
        $this->cursor += $cardH + 18;
    }

    protected function chartPanels(array $charts, string $title): void
    {
        $charts = array_values(array_filter($charts));
        if (!$charts) return;
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;
        $count = count($charts);
        $panelH = $count === 1 ? 190 : 168;
        $topPad = 10;

        if ($this->cursor + $topPad + $panelH > $this->pageH - 56) {
            $this->footer();
            $this->pdf->newPage();
            $this->cursor = $this->margin;
        }
        $panelTop = $this->cursor + $topPad;
        if ($count === 1) {
            $this->drawPanel($charts[0], $this->margin, $panelTop, $w, $panelH);
        } else {
            $gap = 14;
            $panelW = ($w - $gap) / 2;
            for ($i = 0; $i < $count; $i++) {
                $this->drawPanel($charts[$i], $this->margin + $i * ($panelW + $gap), $panelTop, $panelW, $panelH);
            }
        }
        $this->cursor = $panelTop + $panelH + 12;
    }

    protected function drawPanel(array $chart, float $left, float $top, float $width, float $height): void
    {
        $p = $this->pdf;
        $p->setTextColor(30, 36, 52);
        $p->text($this->bold, 9, $left, $top, $this->fit($chart['title'] ?? '', $this->bold, 9, $width));
        $areaTop = $top + 7;
        $areaH = $height - 17;
        switch ($chart['type'] ?? 'bars') {
            case 'line': $this->drawLine($chart, $left, $areaTop, $width, $areaH); break;
            case 'hbar': $this->drawHbars($chart, $left, $areaTop, $width, $areaH); break;
            case 'pie':  $this->drawPie($chart, $left, $areaTop, $width, $areaH); break;
            default:     $this->drawBars($chart, $left, $areaTop, $width, $areaH);
        }
    }

    protected function drawBars(array $chart, float $left, float $top, float $width, float $height): void
    {
        $p = $this->pdf;
        $data = $chart['data'] ?? [];
        $xKey = $chart['xKey'] ?? 'label';
        $yKey = $chart['yKey'] ?? 'value';
        $color = $chart['color'] ?? self::GOLD;
        if (!$data) return;
        $values = array_map(fn($d) => (float)($d[$yKey] ?? 0), $data);
        $max = max(array_merge($values, [1]));

        $padL = 42; $padB = 24; $padT = 6; $padR = 6;
        $plotW = $width - $padL - $padR;
        $plotH = $height - $padT - $padB;
        $x0 = $left + $padL;
        $y0 = $top + $plotH + $padT;

        $p->setLineWidth(0.4);
        for ($i = 0; $i <= 4; $i++) {
            $f = $i / 4;
            $gy = $y0 - $plotH * $f;
            $p->setDrawColor(...self::FADED);
            $p->line($x0, $gy, $x0 + $plotW, $gy);
            $p->setTextColor(...self::LIGHT);
            $p->text($this->font, 6.5, $x0 - 5, $gy - 2.5, $this->shortNum($max * $f), ['align' => 'right']);
        }

        $n = count($data);
        $terminal = $n > 14 ? 8 : 12;
        $slot = $plotW / $n;
        $bw = max(2, $slot * 0.62);
        $labelStep = $n > 14 ? (int)ceil($n / 12) : 1;
        $p->setLineWidth(0.4);
        foreach ($data as $i => $d) {
            $val = (float)($d[$yKey] ?? 0);
            $bh = max(1, ($val / $max) * $plotH);
            $bx = $x0 + $i * $slot + ($slot - $bw) / 2;
            $p->setFillColor(...$color);
            $p->rect($bx, $y0 - $bh, $bw, $bh, 'F');

            if ($i % $labelStep === 0) {
                $label = $this->fit((string)($d[$xKey] ?? ''), $this->font, 6, $slot * $labelStep + 6);
                $p->setTextColor(...self::LIGHT);
                $p->text($this->font, 6, $bx + $bw / 2, $y0 + 10, $label, ['align' => 'center']);
            }
        }
        $step = max(1, (int)ceil($n / 10));
        foreach ($data as $i => $d) {
            if ($i % $step !== 0) continue;
            $val = (float)($d[$yKey] ?? 0);
            $bh = max(1, ($val / $max) * $plotH);
            $bx = $x0 + $i * $slot + ($slot - $bw) / 2;
            $p->setTextColor(...$color);
            $p->text($this->bold, 6, $bx + $bw / 2, $y0 - $bh - 3, $this->shortNum($val), ['align' => 'center']);
        }
    }

    protected function drawLine(array $chart, float $left, float $top, float $width, float $height): void
    {
        $p = $this->pdf;
        $data = $chart['data'] ?? [];
        $xKey = $chart['xKey'] ?? 'label';
        $yKey = $chart['yKey'] ?? 'value';
        $color = $chart['color'] ?? self::GOLD;
        if (!$data) return;

        $values = array_map(fn($d) => (float)($d[$yKey] ?? 0), $data);
        $max = max(array_merge($values, [1]));

        $padL = 42; $padB = 24; $padT = 8; $padR = 12;
        $plotW = $width - $padL - $padR;
        $plotH = $height - $padT - $padB;
        $x0 = $left + $padL;
        $y0 = $top + $plotH + $padT;

        $p->setLineWidth(0.4);
        for ($i = 0; $i <= 4; $i++) {
            $f = $i / 4;
            $gy = $y0 - $plotH * $f;
            $p->setDrawColor(...self::FADED);
            $p->line($x0, $gy, $x0 + $plotW, $gy);
            $p->setTextColor(...self::LIGHT);
            $p->text($this->font, 6.5, $x0 - 5, $gy - 2.5, $this->shortNum($max * $f), ['align' => 'right']);
        }

        $n = count($data);
        $pts = [];
        foreach ($data as $i => $d) {
            $v = (float)($d[$yKey] ?? 0);
            $px = $x0 + ($n > 1 ? ($i / ($n - 1)) * $plotW : 0);
            $py = $y0 - ($v / $max) * $plotH;
            $pts[] = [$px, $py];
        }

        if (count($pts) > 1) {
            $tint = [(int)(255 - (255 - $color[0]) * 0.84), (int)(255 - (255 - $color[1]) * 0.84), (int)(255 - (255 - $color[2]) * 0.84)];
            $poly = array_merge($pts, [[$pts[count($pts) - 1][0], $y0], [$pts[0][0], $y0]]);
            $p->setFillColor(...$tint);
            $p->poly($poly, true);
        }

        $p->setDrawColor(...$color);
        $p->setLineWidth(1.2);
        for ($i = 0; $i < count($pts) - 1; $i++) {
            $p->line($pts[$i][0], $pts[$i][1], $pts[$i + 1][0], $pts[$i + 1][1]);
        }
        $step = max(1, (int)ceil($n / 10));
        foreach ($pts as $i => $pt) {
            if ($i % $step === 0) {
                $label = $this->fit((string)($data[$i][$xKey] ?? ''), $this->font, 6.5, $plotW / $step + 8);
                $p->setTextColor(...self::LIGHT);
                $p->text($this->font, 6.5, $pt[0], $y0 + 10, $label, ['align' => 'center']);
            }
            $p->setFillColor(255, 255, 255);
            $p->ellipse($pt[0], $pt[1], 1.7, 1.7, 'F');
            $p->setFillColor(...$color);
            $p->ellipse($pt[0], $pt[1], 1, 1, 'F');
        }
    }

    protected function drawHbars(array $chart, float $left, float $top, float $width, float $height): void
    {
        $p = $this->pdf;
        $data = array_slice($chart['data'] ?? [], 0, 10);
        $color = $chart['color'] ?? self::GOLD;
        if (!$data) return;

        $values = array_map(fn($d) => (float)($d['value'] ?? array_values($d)[1] ?? 0), $data);
        $max = max(array_merge($values, [1]));

        $labelW = min($width * 0.34, 120);
        $rowH = max(10, min(20, floor(($height - 10) / count($data))));
        $barX = $left + $labelW;
        $barW = $width - $labelW - 6;
        $barH = max(3, $rowH - 6);

        $palette = [self::BLUE, self::SUCCESS, self::GOLD, self::PURPLE, self::PINK, self::TEAL];
        $p->setLineWidth(0.3);
        foreach ($data as $i => $d) {
            $label = (string)($d['label'] ?? array_values($d)[0] ?? '');
            $val = (float)($d['value'] ?? array_values($d)[1] ?? 0);
            $pct = $val / $max;
            $by = $top + 8 + $i * $rowH;
            $col = is_array($color) ? $color : $palette[$i % count($palette)];
            $p->setTextColor(40, 46, 62);
            $p->text($this->font, 7, $barX - 8, $by + $barH / 2 + 2, $this->fit($label, $this->font, 7, $labelW - 6), ['align' => 'right']);
            $p->setFillColor(240, 242, 246);
            $p->rect($barX, $by, $barW, $barH, 'F');
            $p->setFillColor(...$col);
            $p->rect($barX, $by, max(2, $barW * $pct), $barH, 'F');
            $p->setTextColor(...$col);
            $p->text($this->bold, 7, $left + $width - 2, $by + $barH / 2 + 2, $this->shortNum($val), ['align' => 'right']);
        }
    }

    protected function drawPie(array $chart, float $left, float $top, float $width, float $height): void
    {
        $p = $this->pdf;
        $data = array_values(array_filter($chart['data'] ?? [], fn($d) => count($d) > 1 && (float)array_values($d)[1] > 0));
        if (!$data) return;
        $total = array_sum(array_map(fn($d) => (float)array_values($d)[1], $data));
        if ($total <= 0) return;

        $cx = $left + $width * 0.30;
        $cy = $top + $height / 2;
        $r = min(46, $height / 2 - 8);

        $palette = $chart['colors'] ?? [self::GOLD, self::BLUE, self::SUCCESS, self::PURPLE, self::ORANGE, self::PINK, self::TEAL];
        $start = -90;
        foreach ($data as $i => $d) {
            $fraction = (float)array_values($d)[1] / $total;
            $sweep = $fraction * 360;
            if ($sweep < 0.3) continue;
            $p->setFillColor(...($palette[$i % count($palette)]));
            $this->pieSlice($cx, $cy, $r, $start, $start + $sweep);
            $start += $sweep;
        }
        $p->setFillColor(255, 255, 255);
        $p->ellipse($cx, $cy, 22, 22, 'F');
        $p->setTextColor(...self::DARK);
        $p->text($this->bold, 11, $cx, $cy - 4, $this->shortNum($total), ['align' => 'center']);
        $p->text($this->font, 6.5, $cx, $cy + 7, 'TOTAL', ['align' => 'center']);

        $lx = $cx + $r + 16;
        $legendW = ($left + $width) - $lx - 4;
        $rowH = 15;
        $maxItems = min(count($data), 6);
        $legendTop = $cy - (($maxItems - 1) * $rowH) / 2;
        for ($i = 0; $i < $maxItems; $i++) {
            $d = $data[$i];
            $color = $palette[$i % count($palette)];
            $p->setFillColor(...$color);
            $p->rect($lx, $legendTop + $i * $rowH, 7, 7, 'F');
            $label = (string)array_values($d)[0];
            $pct = round((float)array_values($d)[1] / $total * 100);
            $p->setTextColor(...$color);
            $p->text($this->bold, 7, $lx + 10, $legendTop + $i * $rowH + 6, $pct . '%');
            $p->setTextColor(40, 46, 62);
            $p->text($this->font, 7, $lx + 30, $legendTop + $i * $rowH + 6, $this->fit($label, $this->font, 7, $legendW - 26));
        }
    }

    protected function pieSlice(float $cx, float $cy, float $r, float $a1, float $a2): void
    {
        // Convert to slice approximated by a polygon (25 segments max)
        $segments = max(2, min(25, (int)round(($a2 - $a1) / 6)));
        $pts = [[$cx, $cy]];
        for ($i = 0; $i <= $segments; $i++) {
            $ang = deg2rad($a1 + ($a2 - $a1) * $i / $segments);
            $pts[] = [$cx + $r * cos($ang), $cy + $r * sin($ang)];
        }
        $this->pdf->poly($pts, true);
    }

    protected function dataTable(string $title, array $columns, array $rows): void
    {
        if (!$columns || !$rows) return;
        $p = $this->pdf;
        $w = $this->pageW - $this->margin * 2;

        if ($this->cursor + 90 > $this->pageH - 40) {
            $this->footer();
            $this->pdf->newPage();
            $this->cursor = $this->margin;
        }

        $p->setTextColor(30, 36, 52);
        $p->text($this->bold, 11, $this->margin, $this->cursor + 8, $title . ' — Details');

        $rowH = 20;
        $headerY = $this->cursor + 20;
        $colCount = count($columns);
        $colW = ($w - ($colCount - 1) * 1) / $colCount;
        if ($colCount > 6) $rowH = 15;

        // header
        $p->setFillColor(...self::DARK);
        $p->rect($this->margin, $headerY, $w, $rowH, 'F');
        $p->setFillColor(...self::GOLD);
        $p->rect($this->margin, $headerY, 3, $rowH, 'F');
        $p->setTextColor(255, 255, 255);
        foreach ($columns as $i => $c) {
            $p->text($this->bold, 7.5, $this->margin + $i * $colW + 8, $headerY + $rowH / 2 + 2.5, strtoupper($this->fit((string)$c, $this->bold, 7.5, $colW - 16)), ['align' => 'left']);
        }
        $this->cursor = $headerY + $rowH;

        // rows
        $rowIdx = 0;
        foreach ($rows as $row) {
            $vals = array_values($row);
            if ($this->cursor + $rowH > $this->pageH - 36) {
                $this->footer();
                $this->pdf->newPage();
                $this->cursor = $this->margin;
                // repeat header
                $p->setFillColor(...self::DARK);
                $p->rect($this->margin, $this->cursor, $w, $rowH, 'F');
                $p->setFillColor(...self::GOLD);
                $p->rect($this->margin, $this->cursor, 3, $rowH, 'F');
                $p->setTextColor(255, 255, 255);
                foreach ($columns as $i => $c) {
                    $p->text($this->bold, 7.5, $this->margin + $i * $colW + 8, $this->cursor + $rowH / 2 + 2.5, strtoupper($this->fit((string)$c, $this->bold, 7.5, $colW - 16)));
                }
                $this->cursor += $rowH;
            }

            if ($rowIdx % 2 === 0) {
                $p->setFillColor(248, 249, 251);
                $p->rect($this->margin, $this->cursor, $w, $rowH, 'F');
            }
            $p->setDrawColor(...self::FADED);
            $p->setLineWidth(0.3);
            $p->line($this->margin, $this->cursor + $rowH, $this->margin + $w, $this->cursor + $rowH);

            $p->setTextColor(40, 46, 62);
            foreach ($columns as $i => $c) {
                $val = $vals[$i] ?? '';
                if (is_numeric($val)) {
                    [$cell, $cellSize] = $this->fitNum($this->fmt($val), $colW - 16);
                    $p->text($this->font, $cellSize, $this->margin + $i * $colW + $colW - 8, $this->cursor + $rowH / 2 + 2.5, $cell, ['align' => 'right']);
                } else {
                    $p->text($this->font, 7.5, $this->margin + $i * $colW + 8, $this->cursor + $rowH / 2 + 2.5, $this->fit((string)$val, $this->font, 7.5, $colW - 16));
                }
            }
            $this->cursor += $rowH;
            $rowIdx++;
        }
        $this->footer();
    }

    protected function footer(): void
    {
        $p = $this->pdf;
        $y = $this->pageH - 26;
        $p->setDrawColor(...self::FADED);
        $p->setLineWidth(0.4);
        $p->line($this->margin, $y, $this->pageW - $this->margin, $y);
        $p->setTextColor(...self::LIGHT);
        $w = $this->pageW - $this->margin * 2;
        $p->text($this->font, 7.5, $this->margin, $y + 10, 'Hospitality Management System — Confidential');
        $p->text($this->font, 7.5, $this->margin + $w, $y + 10, 'Page ' . $this->pdf->pageNumber(), ['align' => 'right']);
    }

    /* ───────────────────────── formatting ───────────────────────── */

    protected function fmt($v, string $currency = ''): string
    {
        if (is_numeric($v)) {
            $decimals = (fmod((float)$v, 1) == 0) ? 0 : 2;
            $out = number_format((float)$v, $decimals);
            return $currency ? $currency . ' ' . $out : $out;
        }
        return (string)$v;
    }

    protected function shortNum(float $v): string
    {
        if (abs($v) >= 1000000) return round($v / 1000000, 1) . 'M';
        if (abs($v) >= 1000) return round($v / 1000, 1) . 'k';
        if (floor($v) === $v) return (string)$v;
        return number_format($v, 1);
    }

    protected function shrink(string $s, float $maxChars): string
    {
        if ($s === '' || mb_strlen($s) <= $maxChars) {
            return $s;
        }
        return mb_substr($s, 0, (int)$maxChars - 1) . '…';
    }

    /** Truncate a string to fit within a maximum pixel width. */
    protected function fit(string $s, string $font, float $size, float $maxW): string
    {
        $maxW = max(8, $maxW);
        if ($s === '' || $this->pdf->getStringWidth($font, $size, $s) <= $maxW) {
            return $s;
        }
        return $this->pdf->truncate($s, $font, $size, $maxW);
    }

    /** Auto-shrink font size (then truncate) so a big value fits a card. */
    protected function fitValue(string $s, float $maxW): array
    {
        $size = 15;
        while ($size >= 9 && $this->pdf->getStringWidth($this->bold, $size, $s) > $maxW) {
            $size -= 1;
        }
        if ($size >= 9) return [$s, $size];
        return [$this->pdf->truncate($s, $this->bold, 9, $maxW), 9];
    }

    /** Auto-shrink font size (then truncate) so a numeric value fits a table cell. */
    protected function fitNum(string $s, float $maxW): array
    {
        $size = 7.5;
        while ($size >= 5.5 && $this->pdf->getStringWidth($this->font, $size, $s) > $maxW) {
            $size -= 0.5;
        }
        if ($size >= 5.5) return [$s, $size];
        return [$this->pdf->truncate($s, $this->font, 5.5, $maxW), 5.5];
    }
}