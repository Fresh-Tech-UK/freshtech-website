<?php
declare(strict_types=1);

// Seasonal email signature banner for signatures that cannot schedule their own
// (the SuperOps reply template). /email/banner.png redirects to today's banner
// and /email/banner-link to the page it advertises, using the same dates as the
// Exclaimer signatures. Dates are UK local. Where ranges overlap, the shorter
// one wins; outside every range the Cyber Essentials Plus banner shows.
const EMAIL_BANNER_ORIGIN = 'https://fresh-tech.uk';
const EMAIL_BANNER_DEFAULT = ['cyber-essentials-plus', '/blog/cyber-essentials-plus-what-it-proves'];

/** @return list<array{0:string,1:string,2:string,3:string}> [slug, link, first day, last day] as Y-m-d. */
function email_banner_ranges(int $year): array {
    // Moving days: Safer Internet Day is the second Tuesday in February and
    // World Password Day the first Thursday in May. Each banner runs the week up to the day.
    $saferInternet = new DateTimeImmutable("second tuesday of february $year");
    $worldPassword = new DateTimeImmutable("first thursday of may $year");
    $week = static fn(DateTimeImmutable $day): array => [$day->modify('-6 days')->format('Y-m-d'), $day->format('Y-m-d')];
    return [
        ['new-year', '/it-health-check', ($year - 1) . '-12-27', "$year-01-15"],
        ['data-protection-day', '/blog/data-privacy-day-small-business-gdpr', "$year-01-22", "$year-01-28"],
        ['safer-internet-day', '/blog/safer-internet-day-2026-deepfakes', ...$week($saferInternet)],
        ['st-davids-day', '/', "$year-02-22", "$year-03-01"],
        ['world-backup-day', '/blog/world-backup-day-2026-ransomware-reality', "$year-03-24", "$year-03-31"],
        ['spring', '/it-health-check', "$year-04-01", "$year-05-15"],
        ['st-georges-day', '/', "$year-04-17", "$year-04-23"],
        ['world-password-day', '/blog/world-password-day-2026-post-password-era', ...$week($worldPassword)],
        ['summer', '/resources', "$year-07-01", "$year-08-31"],
        ['autumn', '/contact', "$year-09-01", "$year-09-30"],
        ['cyber-security-awareness-month', '/blog/how-to-spot-phishing-emails', "$year-10-01", "$year-10-20"],
        ['halloween', '/email-security-guide', "$year-10-21", "$year-10-31"],
        ['christmas', '/', "$year-12-01", "$year-12-26"],
        ['new-year', '/it-health-check', "$year-12-27", ($year + 1) . '-01-15'],
    ];
}

/** @return array{0:string,1:string} [slug, link path] for a UK calendar day. */
function email_banner_for(DateTimeImmutable $day): array {
    $date = $day->format('Y-m-d');
    $best = null;
    $bestLength = PHP_INT_MAX;
    foreach (email_banner_ranges((int) $day->format('Y')) as [$slug, $link, $first, $last]) {
        if ($date < $first || $date > $last) continue;
        $length = (int) (new DateTimeImmutable($first))->diff(new DateTimeImmutable($last))->days;
        if ($length < $bestLength) { $best = [$slug, $link]; $bestLength = $length; }
    }
    return $best ?? EMAIL_BANNER_DEFAULT;
}

function email_banner_http(string $method, string $uri, ?callable $clock = null): array {
    $now = ($clock ?? static fn(): float => microtime(true))();
    $day = (new DateTimeImmutable('@' . (int) $now))->setTimezone(new DateTimeZone('Europe/London'));
    // Email clients and image proxies must ask again rather than keep last season's answer.
    $headers = ['Cache-Control' => 'no-store', 'Content-Type' => 'text/plain; charset=utf-8', 'X-Content-Type-Options' => 'nosniff'];
    $path = parse_url($uri, PHP_URL_PATH);
    if ($path !== '/email/banner.png' && $path !== '/email/banner-link') return [404, $headers + ['Content-Length' => '0'], ''];
    if (!in_array($method, ['GET', 'HEAD'], true)) return [405, $headers + ['Allow' => 'GET, HEAD', 'Content-Length' => '0'], ''];
    [$slug, $link] = email_banner_for(new DateTimeImmutable($day->format('Y-m-d')));
    $location = EMAIL_BANNER_ORIGIN . ($path === '/email/banner.png' ? "/email/banners/$slug.png" : $link);
    return [302, $headers + ['Location' => $location, 'Content-Length' => '0'], ''];
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    ini_set('display_errors', '0');
    header_remove('X-Powered-By');
    try { [$status, $headers] = email_banner_http($_SERVER['REQUEST_METHOD'] ?? '', $_SERVER['REQUEST_URI'] ?? ''); }
    catch (Throwable) {
        $status = 302;
        $headers = ['Cache-Control' => 'no-store', 'Content-Length' => '0', 'Location' => EMAIL_BANNER_ORIGIN
            . ((parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) === '/email/banner-link') ? EMAIL_BANNER_DEFAULT[1] : '/email/banners/' . EMAIL_BANNER_DEFAULT[0] . '.png')];
    }
    http_response_code($status);
    foreach ($headers as $name => $value) header($name . ': ' . $value);
}
