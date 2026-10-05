<?php

namespace App\Core;

/**
 * Minimal pure-PHP PDF generator (no external dependencies).
 * Produces standards-compliant PDF 1.4 files with text, rectangles,
 * lines, polygons, ellipses, and embedded PNG/JPEG images.
 */
class Pdf
{
    public float $w = 595.28; // A4 width (pt)
    public float $h = 841.89; // A4 height (pt)

    protected array $pages = [];
    protected string $cur = '';
    protected int $pageNum = 0;

    protected array $images = [];
    protected int $imgCounter = 0;

    protected const FONT_DESC = [
        'Helvetica'         => ['Helvetica', 0],
        'Helvetica-Bold'    => ['Helvetica-Bold', 0],
        'Helvetica-Oblique' => ['Helvetica-Oblique', 0],
        'Courier'           => ['Courier', 0],
        'Courier-Bold'      => ['Courier-Bold', 0],
        'Times-Roman'       => ['Times-Roman', 0],
        'Times-Bold'        => ['Times-Bold', 0],
        'Times-Italic'      => ['Times-Italic', 0],
    ];

    public function __construct(string $orientation = 'portrait')
    {
        if ($orientation === 'landscape') {
            [$this->w, $this->h] = [$this->h, $this->w];
        }
        $this->newPage();
    }

    public function newPage(): void
    {
        if ($this->pageNum > 0) $this->pages[] = $this->cur;
        $this->cur = '';
        $this->pageNum++;
        $this->setLineWidth(0.2);
        $this->setDrawColor(0, 0, 0);
        $this->setFillColor(255, 255, 255);
        $this->setTextColor(0, 0, 0);
    }

    public function pageNumber(): int
    {
        return $this->pageNum;
    }

    /* ───────────────────────── color / style ───────────────────────── */

    public function setDrawColor(int $r, int $g, int $b): void
    {
        $this->cur .= sprintf('%.3f %.3f %.3f RG' . "\n", $r / 255, $g / 255, $b / 255);
    }
    public function setFillColor(int $r, int $g, int $b): void
    {
        $this->cur .= sprintf('%.3f %.3f %.3f rg' . "\n", $r / 255, $g / 255, $b / 255);
    }
    public function setTextColor(int $r, int $g, int $b): void
    {
        $this->cur .= sprintf('%.3f %.3f %.3f rg' . "\n", $r / 255, $g / 255, $b / 255);
    }
    public function setLineWidth(float $w): void
    {
        $this->cur .= sprintf('%.3f w' . "\n", $w);
    }
    public function setFont(string $name, float $size): void
    {
        $f = self::FONT_DESC[$name] ?? self::FONT_DESC['Helvetica'];
        $this->cur .= sprintf('/%s %s Tf' . "\n", $f[0], $size);
    }

    /* ───────────────────────── shapes ───────────────────────── */

    public function rect(float $x, float $y, float $w, float $h, string $style = 'D'): void
    {
        $op = match ($style) {
            'F' => 'f', 'D' => 'S', 'DF', 'FD', 'B' => 'B',
            default => 'S'
        };
        $yPdf = $this->h - $y - $h;
        $this->cur .= sprintf('%.2f %.2f %.2f %.2f re %s' . "\n", $x, $yPdf, $w, $h, $op);
    }

    public function line(float $x1, float $y1, float $x2, float $y2): void
    {
        $this->cur .= sprintf('%.2f %.2f m %.2f %.2f l S' . "\n", $x1, $this->h - $y1, $x2, $this->h - $y2);
    }

    public function poly(array $pts, bool $filled = false): void
    {
        if (!$pts) return;
        $s = sprintf('%.2f %.2f m', $pts[0][0], $this->h - $pts[0][1]);
        for ($i = 1; $i < count($pts); $i++) {
            $s .= sprintf(' %.2f %.2f l', $pts[$i][0], $this->h - $pts[$i][1]);
        }
        $s .= ' h ' . ($filled ? 'f' : 'S');
        $this->cur .= $s . "\n";
    }

    public function ellipse(float $cx, float $cy, float $rx, float $ry, string $style = 'D'): void
    {
        $cyPdf = $this->h - $cy;
        $op = match ($style) {
            'F' => 'f', 'DF', 'FD', 'B' => 'B',
            default => 'S'
        };
        $k = 0.5522847498;
        $s = sprintf(
            '%.2f %.2f m %.2f %.2f %.2f %.2f %.2f %.2f c ' .
            '%.2f %.2f %.2f %.2f %.2f %.2f c ' .
            '%.2f %.2f %.2f %.2f %.2f %.2f c ' .
            '%.2f %.2f %.2f %.2f %.2f %.2f c %s',
            $cx - $rx, $cyPdf,
            $cx - $rx, $cyPdf + $ry * $k, $cx - $rx * $k, $cyPdf + $ry, $cx, $cyPdf + $ry,
            $cx + $rx * $k, $cyPdf + $ry, $cx + $rx, $cyPdf + $ry * $k, $cx + $rx, $cyPdf,
            $cx + $rx, $cyPdf - $ry * $k, $cx + $rx * $k, $cyPdf - $ry, $cx, $cyPdf - $ry,
            $cx - $rx * $k, $cyPdf - $ry, $cx - $rx, $cyPdf - $ry * $k, $cx - $rx, $cyPdf,
            $op
        );
        $this->cur .= $s . "\n";
    }

    /* ───────────────────────── text ───────────────────────── */

    public function text(string $font, float $size, float $x, float $y, string $txt, array $opts = []): void
    {
        $w = $this->getStringWidth($font, $size, $txt);
        $align = $opts['align'] ?? 'left';
        switch ($align) {
            case 'center':
                if (isset($opts['width'])) $x += ($opts['width'] - $w) / 2;
                else $x -= $w / 2;
                break;
            case 'right':
                if (isset($opts['width'])) $x += $opts['width'] - $w;
                else $x -= $w;
                break;
        }
        $this->setFont($font, $size);
        $esc = $this->escape($txt);
        $this->cur .= sprintf('BT %.2f %.2f Td (%s) Tj ET' . "\n", $x, $this->h - $y, $esc);
    }

    public function getStringWidth(string $font, float $size, string $txt): float
    {
        $avg = ($font === 'Courier' || $font === 'Courier-Bold') ? 0.6 : 0.5;
        $len = 0;
        foreach (str_split($txt) as $ch) {
            $len += ord($ch) > 127 ? 1.0 : $avg;
        }
        return $len * $size;
    }

    public function truncate(string $txt, string $font, float $size, float $maxW): string
    {
        if ($this->getStringWidth($font, $size, $txt) <= $maxW) return $txt;
        while (strlen($txt) > 1 && $this->getStringWidth($font, $size, $txt . '…') > $maxW) {
            $txt = mb_substr($txt, 0, mb_strlen($txt) - 1);
        }
        return $txt . '…';
    }

    protected function escape(string $s): string
    {
        return preg_replace('/[\x00-\x1F\x7F]/', '', str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $s));
    }

    /* ───────────────────────── images ───────────────────────── */

    public function image(string $file, float $x, float $y, float $w, float $h = 0): void
    {
        if (!file_exists($file)) return;
        $info = @getimagesize($file);
        if (!$info) return;
        $mime = $info['mime'] ?? '';
        $h = $h ?: ($w * $info[1] / max(1, $info[0]));

        $id = null;
        if ($mime === 'image/png') {
            $id = $this->addPng($file);
        } elseif ($mime === 'image/jpeg') {
            $id = $this->addJpg($file);
        }
        if ($id) {
            $this->cur .= sprintf('q %.2f 0 0 %.2f %.2f %.2f cm /I%d Do Q' . "\n", $w, $h, $x, $this->h - $y - $h, $id);
        }
    }

    protected function addPng(string $file): ?int
    {
        if (!function_exists('imagecreatefrompng')) return null;
        $img = @imagecreatefrompng($file);
        if (!$img) return null;
        $w = imagesx($img);
        $h = imagesy($img);

        // Flatten alpha onto a white background so the image renders in the PDF.
        $flat = imagecreatetruecolor($w, $h);
        $white = imagecolorallocate($flat, 255, 255, 255);
        imagefill($flat, 0, 0, $white);
        imagecopy($flat, $img, 0, 0, 0, 0, $w, $h);
        imagedestroy($img);

        if (function_exists('imagepalettetotruecolor')) imagepalettetotruecolor($flat);

        ob_start();
        imagepng($flat);
        $data = ob_get_clean();
        imagedestroy($flat);

        $this->imgCounter++;
        $n = $this->imgCounter;
        $this->images[$n] = ['w' => $w, 'h' => $h, 'data' => $data, 'png' => true];
        return $n;
    }

    protected function addJpg(string $file): ?int
    {
        $data = @file_get_contents($file);
        if (!$data) return null;
        $info = @getimagesize($file);
        if (!$info) return null;
        $this->imgCounter++;
        $n = $this->imgCounter;
        $this->images[$n] = ['w' => $info[0], 'h' => $info[1], 'data' => $data, 'jpg' => true];
        return $n;
    }

    /* ───────────────────────── output ───────────────────────── */

    public function output(string $name = ''): string
    {
        $this->pages[] = $this->cur;
        $n = $this->pageNum;
        $fontKeys = array_keys(self::FONT_DESC);
        $fontCount = count($fontKeys);
        $imgCount = count($this->images);

        $catObj = 1;
        $pagesObj = 2;
        $fontObjStart = 3;
        $imgObjStart = $fontObjStart + $fontCount;
        $pageObjStart = $imgObjStart + $imgCount;
        $totalCount = $pageObjStart + $n * 2;

        $offsets = [];
        $out = "%PDF-1.4\n";

        // Catalog
        $offsets[$catObj] = strlen($out);
        $out .= "$catObj 0 obj\n<< /Type /Catalog /Pages $pagesObj 0 R >>\nendobj\n";

        // Pages tree
        $offsets[$pagesObj] = strlen($out);
        $kids = '';
        for ($i = 0; $i < $n; $i++) {
            $kids .= ($pageObjStart + $i * 2) . " 0 R ";
        }
        $out .= "$pagesObj 0 obj\n<< /Type /Pages /Kids [ $kids] /Count $n >>\nendobj\n";

        // Fonts
        $fontIds = [];
        foreach ($fontKeys as $i => $key) {
            $obj = $fontObjStart + $i;
            $offsets[$obj] = strlen($out);
            $fontIds[$key] = $obj;
            $fname = self::FONT_DESC[$key][0];
            $out .= "$obj 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /$fname /Encoding /WinAnsiEncoding >>\nendobj\n";
        }

        // Images
        $imgKids = [];
        if ($imgCount > 0) {
            foreach ($this->images as $idx => $img) {
                $obj = $imgObjStart + $idx - 1;
                $offsets[$obj] = strlen($out);
                $imgKids[$idx] = $obj;
                $data = $img['data'];
                if (!empty($img['png'])) {
                    $stream = gzcompress($data, 6);
                    $out .= "$obj 0 obj\n<< /Type /XObject /Subtype /Image /Width {$img['w']} /Height {$img['h']} " .
                        "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length " . strlen($stream) . " >>\nstream\n" . $stream . "\nendstream\nendobj\n";
                } else {
                    $out .= "$obj 0 obj\n<< /Type /XObject /Subtype /Image /Width {$img['w']} /Height {$img['h']} " .
                        "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " . strlen($data) . " >>\nstream\n" . $data . "\nendstream\nendobj\n";
                }
            }
        }

        // Pages
        foreach ($this->pages as $pi => $pageStream) {
            $pageObj = $pageObjStart + $pi * 2;
            $contentObj = $pageObjStart + $pi * 2 + 1;

            $stream = gzcompress($pageStream, 6);
            $offsets[$contentObj] = strlen($out);
            $out .= "$contentObj 0 obj\n<< /Length " . strlen($stream) . " /Filter /FlateDecode >>\nstream\n" . $stream . "\nendstream\nendobj\n";

            $resources = "<< /Font << ";
            foreach ($fontKeys as $fkey) {
                $resources .= "/$fkey {$fontIds[$fkey]} 0 R ";
            }
            $resources .= ">> /XObject << ";
            foreach ($imgKids as $iid => $iobj) {
                $resources .= "/I$iid $iobj 0 R ";
            }
            $resources .= ">> >>";

            $offsets[$pageObj] = strlen($out);
            $out .= "$pageObj 0 obj\n<< /Type /Page /Parent $pagesObj 0 R /MediaBox [0 0 {$this->w} {$this->h}] /Resources $resources /Contents $contentObj 0 R >>\nendobj\n";
        }

        // xref
        $xrefOffset = strlen($out);
        $out .= "xref\n0 $totalCount\n";
        $out .= "0000000000 65535 f \n";
        for ($i = 1; $i < $totalCount; $i++) {
            $out .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $out .= "trailer\n<< /Size $totalCount /Root $catObj 0 R >>\nstartxref\n$xrefOffset\n%%EOF\n";
        return $out;
    }
}